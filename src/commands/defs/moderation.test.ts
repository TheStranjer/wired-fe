/**
 * Tests for `/invite`, `/kick`, `/ban` and `/unban` (WFE-373): each sends its
 * request for the focused room, a user without the power sends nothing and
 * is told why, a server refusal prints one line, and a line that is not a
 * user id (or has a reason where none is taken) or is typed outside a room
 * window is refused.
 */
import { describe, expect, it } from 'vitest';

import { command as ban } from './ban';
import { command as invite } from './invite';
import { command as kick } from './kick';
import { command as unban } from './unban';
import { fakeCommandContext } from '../../test/commandContext';
import {
  CREATED_BY_ME,
  OTHER,
  contextOn,
  homeserver,
  levels,
  roomContext,
} from '../../test/roomCommand';
import { ME, roomDesk } from '../../test/roomWindow';
import type { CommandDefinition } from '../types';

const ROOM_PATH = '/v3/rooms/!room%3Awired.example';

/** The four commands: its definition, the verb of its path, and the line it prints. */
const MOVES: readonly (readonly [string, CommandDefinition, string])[] = [
  ['invite', invite, `Invited ${OTHER}`],
  ['kick', kick, `Kicked ${OTHER}`],
  ['ban', ban, `Banned ${OTHER}`],
  ['unban', unban, `Unbanned ${OTHER}`],
];

describe.each(MOVES)('/%s', (verb, definition, done) => {
  it('requires the matrix capability', () => {
    expect(definition.requires).toBe('matrix');
  });

  it('sends its request for the focused room and prints what it did', async () => {
    const sent = homeserver();
    const { context, print } = roomContext({ state: [CREATED_BY_ME] });

    const outcome = await definition.run(OTHER, context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent).toStrictEqual([
      { method: 'POST', path: `${ROOM_PATH}/${verb}`, body: { user_id: OTHER } },
    ]);
    expect(print).toHaveBeenCalledExactlyOnceWith(done);
  });

  it('sends nothing and says why when the room gives the user too little power', async () => {
    const sent = homeserver();
    const { context } = roomContext({ state: [levels({ users: { [ME]: -1 } })] });

    const outcome = await definition.run(OTHER, context);

    expect(sent).toStrictEqual([]);
    expect(outcome).toStrictEqual({
      ok: false,
      message: expect.stringMatching(
        new RegExp(`^You can't /${verb} in this room: it needs`, 'u'),
      ) as string,
    });
  });

  it('prints the server refusal as one line', async () => {
    homeserver(403, { errcode: 'M_FORBIDDEN', error: 'You are not in the room' });
    const { context, print } = roomContext({ state: [CREATED_BY_ME] });

    const outcome = await definition.run(OTHER, context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: `The server refused /${verb}: You are not in the room`,
    });
    expect(print).not.toHaveBeenCalled();
  });

  it('words any other failure as the status window does', async () => {
    homeserver(500, { errcode: 'M_UNKNOWN', error: 'oops' });
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    const outcome = await definition.run(OTHER, context);

    expect(outcome).toStrictEqual({ ok: false, message: 'Matrix error M_UNKNOWN: oops' });
  });

  it('is refused outside a room window with one line and sends nothing', async () => {
    const sent = homeserver();

    const outcome = await definition.run(OTHER, fakeCommandContext());

    expect(sent).toStrictEqual([]);
    expect(outcome).toStrictEqual({
      ok: false,
      message: 'This works only in a Matrix room window',
    });
  });

  it('is refused while the room has not been synced', async () => {
    const outcome = await definition.run(OTHER, contextOn(roomDesk()).context);

    expect(outcome).toStrictEqual({ ok: false, message: 'This room is not available yet' });
  });

  it('is refused for an account without a homeserver or a Matrix identity', async () => {
    const desk = roomDesk({ state: [CREATED_BY_ME], timeline: [], limited: false, ephemeral: [] });
    const noServer = { ...desk, profiles: new Map() };
    const noIdentity = {
      ...desk,
      accounts: desk.accounts.map((account) => ({ ...account, matrix: null })),
    };

    const first = await definition.run(OTHER, contextOn(noServer).context);
    const second = await definition.run(OTHER, contextOn(noIdentity).context);

    expect(first).toStrictEqual({ ok: false, message: 'This room is not available yet' });
    expect(second).toStrictEqual({ ok: false, message: 'This room is not available yet' });
  });

  it('asks for a user and refuses a word that is not a user id', async () => {
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    const blank = await definition.run('  ', context);
    const wrong = await definition.run('bob', context);

    expect(blank).toStrictEqual({
      ok: false,
      message: expect.stringContaining('Usage: /') as string,
    });
    expect(wrong).toStrictEqual({
      ok: false,
      message: 'bob is not a Matrix user id (like @user:server)',
    });
  });
});

describe.each([
  ['kick', kick],
  ['ban', ban],
] as const)('/%s with a reason', (verb, definition) => {
  it('sends the rest of the line as the reason', async () => {
    const sent = homeserver();
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    await definition.run(`${OTHER}   spamming the  wire `, context);

    expect(sent).toStrictEqual([
      {
        method: 'POST',
        path: `${ROOM_PATH}/${verb}`,
        body: { user_id: OTHER, reason: 'spamming the  wire' },
      },
    ]);
  });

  it('refuses a target whose power level is not below the user', async () => {
    const sent = homeserver();
    const { context } = roomContext({
      state: [levels({ users: { [ME]: 60, [OTHER]: 60 } })],
    });

    const outcome = await definition.run(OTHER, context);

    expect(sent).toStrictEqual([]);
    expect(outcome).toStrictEqual({
      ok: false,
      message: `You can't /${verb} ${OTHER}: their power level (60) is not below yours (60)`,
    });
  });
});

describe.each([
  ['invite', invite],
  ['unban', unban],
] as const)('/%s without a reason', (_verb, definition) => {
  it('refuses text after the user', async () => {
    const sent = homeserver();
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    const outcome = await definition.run(`${OTHER} please`, context);

    expect(sent).toStrictEqual([]);
    expect(outcome).toStrictEqual({
      ok: false,
      message: expect.stringContaining('Usage: /') as string,
    });
  });
});

describe('who may act', () => {
  it('lets anyone with the default invite level invite, and asks 50 of a kick', async () => {
    const sent = homeserver();
    const { context } = roomContext({ state: [levels({ users: { [ME]: 10 } })] });

    const invited = await invite.run(OTHER, context);
    const kicked = await kick.run(OTHER, context);

    expect(invited).toStrictEqual({ ok: true });
    expect(kicked).toStrictEqual({
      ok: false,
      message: "You can't /kick in this room: it needs power level 50 and you have 10",
    });
    expect(sent).toHaveLength(1);
  });

  it('asks the kick level of an unban too, and takes the levels the room sets', async () => {
    const sent = homeserver();
    const { context } = roomContext({
      state: [levels({ ban: 10, kick: 80, users: { [ME]: 60 } })],
    });

    const unbanned = await unban.run(OTHER, context);
    const banned = await ban.run(OTHER, context);

    expect(unbanned).toStrictEqual({
      ok: false,
      message: "You can't /unban in this room: it needs power level 80 and you have 60",
    });
    expect(banned).toStrictEqual({ ok: true });
    expect(sent).toHaveLength(1);
  });
});
