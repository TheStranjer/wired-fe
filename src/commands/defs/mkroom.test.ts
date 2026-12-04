/**
 * Tests for `/mkroom` (WFE-413): the createRoom body each flag combination
 * makes, the window it opens (placed as `--in` says), the lines for a taken
 * alias and an unsupported room version, other failures worded as the status
 * window does, and the refusals of a bad line and an instance without Matrix.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { command } from './mkroom';
import { type AppState, initialAppState } from '../../state/appState';
import { roomAwaited } from '../../state/matrixPending';
import { appReducer } from '../../state/reducer';
import { roomWindowOpen } from '../../state/roomsWindow';
import { fakeCommandContext } from '../../test/commandContext';
import { homeserver } from '../../test/roomCommand';
import { ACCOUNT, roomDesk, roomSync } from '../../test/roomWindow';
import { server } from '../../test/server';
import { STATUS_WINDOW_ID } from '../../windows/model';
import type { CommandContext } from '../types';

const NEW_ROOM = '!new:wired.example';

const ENCRYPTION = {
  type: 'm.room.encryption',
  state_key: '',
  content: { algorithm: 'm.megolm.v1.aes-sha2' },
};

/** The state of lain with the status window focused. */
function desk(): AppState {
  const state = roomDesk(roomSync({}));
  return { ...state, windows: { ...state.windows, activeId: STATUS_WINDOW_ID } };
}

/** A context over {@link state}. */
function contextOf(state: AppState = desk()): CommandContext {
  return fakeCommandContext({ state, windows: state.windows });
}

/** The body of the one createRoom call {@link line} sends. */
async function bodyOf(line: string): Promise<unknown> {
  const sent = homeserver(200, { room_id: NEW_ROOM });
  await command.run(line, contextOf());

  expect(sent.map(({ method, path }) => `${method} ${path}`)).toStrictEqual([
    'POST /v3/createRoom',
  ]);

  return sent[0]?.body;
}

describe('/mkroom', () => {
  it('requires the matrix capability', () => {
    expect(command.requires).toBe('matrix');
  });

  it('describes itself from the catalog', () => {
    expect(command.summary).toBe('Create a Matrix room and open its window');
    expect(command.usage).toMatch(/^\/mkroom /u);
  });

  it('makes an encrypted private room by default and opens its window', async () => {
    const sent = homeserver(200, { room_id: NEW_ROOM });
    const context = contextOf();

    const outcome = await command.run('The Wired', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent[0]?.body).toStrictEqual({
      name: 'The Wired',
      preset: 'private_chat',
      initial_state: [ENCRYPTION],
    });
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(
      roomWindowOpen(ACCOUNT.key, NEW_ROOM, NEW_ROOM),
    );
    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith(roomAwaited(ACCOUNT.key, NEW_ROOM));
    expect(context.dispatch).toHaveBeenCalledBefore(vi.mocked(context.dispatchWindows));
  });

  it('makes a public_chat room without encryption for --public', async () => {
    await expect(bodyOf('lobby --public')).resolves.toStrictEqual({
      name: 'lobby',
      preset: 'public_chat',
    });
  });

  it('encrypts a public room when --encrypted is given', async () => {
    await expect(bodyOf('lobby --public --encrypted')).resolves.toStrictEqual({
      name: 'lobby',
      preset: 'public_chat',
      initial_state: [ENCRYPTION],
    });
  });

  it('sends the alias, topic, version and invites under their wire names', async () => {
    const body = await bodyOf(
      'lobby --public --alias lain --topic "present day" --version 12 --invite @bob:wired.example @eve:wired.example',
    );

    expect(body).toStrictEqual({
      name: 'lobby',
      preset: 'public_chat',
      room_alias_name: 'lain',
      topic: 'present day',
      room_version: '12',
      invite: ['@bob:wired.example', '@eve:wired.example'],
    });
  });

  it('takes a name and a topic of several unquoted words', async () => {
    await expect(bodyOf('the wired room --topic present day, present time')).resolves.toMatchObject(
      {
        name: 'the wired room',
        topic: 'present day, present time',
      },
    );
  });

  it('accepts the flags in any order and in any case', async () => {
    await expect(bodyOf('lobby --INVITE @bob:wired.example --Public')).resolves.toStrictEqual({
      name: 'lobby',
      preset: 'public_chat',
      invite: ['@bob:wired.example'],
    });
  });

  it('adds up repeated --invite users, each once', async () => {
    const body = await bodyOf('R --invite @a:x --invite @b:y @a:x');

    expect(body).toMatchObject({ invite: ['@a:x', '@b:y'] });
  });

  it('places the window as --in says', async () => {
    homeserver(200, { room_id: NEW_ROOM });
    const context = contextOf();

    await command.run('lobby --in float', context);

    expect(context.dispatch).toHaveBeenLastCalledWith({
      type: 'openPlaced',
      action: roomWindowOpen(ACCOUNT.key, NEW_ROOM, NEW_ROOM),
      placement: 'float',
    });
  });

  it('prints one line for a taken alias and opens nothing', async () => {
    homeserver(400, { errcode: 'M_ROOM_IN_USE', error: 'Room alias already taken' });
    const context = contextOf();

    const outcome = await command.run('lobby --alias lain', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: 'Could not create the room: that alias is already taken (Room alias already taken)',
    });
    expect(context.dispatch).not.toHaveBeenCalled();
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('prints one line for an unsupported room version', async () => {
    homeserver(400, { errcode: 'M_UNSUPPORTED_ROOM_VERSION', error: 'Unknown room version 3' });

    await expect(command.run('lobby --version 3', contextOf())).resolves.toStrictEqual({
      ok: false,
      message: 'The server does not support that room version (Unknown room version 3)',
    });
  });

  it('words any other failure as the status window does', async () => {
    homeserver(400, { errcode: 'M_BAD_JSON', error: 'Nope' });

    await expect(command.run('lobby', contextOf())).resolves.toStrictEqual({
      ok: false,
      message: 'Matrix error M_BAD_JSON: Nope',
    });
  });

  it('words a failure to reach the server as the status window does', async () => {
    server.use(
      http.post('https://wired.example/_matrix/client/v3/createRoom', () => HttpResponse.error()),
    );
    const context = contextOf();

    const outcome = await command.run('lobby', context);

    expect(outcome.ok).toBe(false);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it.each([
    ['', 'Usage: '],
    ['"lobby', 'Usage: '],
    ['--public', 'Usage: '],
    ['lobby --public now', 'Usage: '],
    ['lobby --alias', 'Usage: '],
    ['lobby --alias a b', 'Usage: '],
    ['lobby --version', 'Usage: '],
    ['lobby --topic', 'Usage: '],
    ['lobby --invite', 'Usage: '],
    ['lobby --nope', 'Unknown option --nope for /mkroom'],
    ['lobby --alias #lain', "#lain is not an alias localpart (it can't hold #, : or spaces)"],
    ['lobby --invite bob', 'bob is not a Matrix user id (like @user:server)'],
  ])('refuses %j and sends nothing', async (line, start) => {
    const sent = homeserver();

    const outcome = await command.run(line, contextOf());

    expect(outcome.ok).toBe(false);
    expect(outcome.ok ? '' : outcome.message).toContain(start);
    expect(sent).toStrictEqual([]);
  });

  it('is refused for an instance that does not offer Matrix', async () => {
    const state = appReducer(initialAppState(), {
      type: 'accounts',
      accounts: [ACCOUNT],
      activeKey: ACCOUNT.key,
    });
    const sent = homeserver();

    const outcome = await command.run('lobby', contextOf(state));

    expect(outcome).toStrictEqual({
      ok: false,
      message: "@lain@wired.example's server doesn't offer Matrix",
    });
    expect(sent).toStrictEqual([]);
  });
});
