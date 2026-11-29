/**
 * Tests for `/topic` (WFE-373): with text it sets `m.room.topic` of the
 * focused room, without it prints the current topic (or that there is none),
 * a user without the power sends nothing, the server's refusal prints one
 * line, and a window that is not a room is refused.
 */
import { describe, expect, it } from 'vitest';

import { command } from './topic';
import { fakeCommandContext } from '../../test/commandContext';
import { CREATED_BY_ME, homeserver, levels, roomContext } from '../../test/roomCommand';
import { ME, stateEvent } from '../../test/roomWindow';

const SET = '/v3/rooms/!room%3Awired.example/state/m.room.topic/';

describe('/topic', () => {
  it('requires the matrix capability', () => {
    expect(command.requires).toBe('matrix');
  });

  it('sets the topic to the whole line', async () => {
    const sent = homeserver(200, { event_id: '$topic' });
    const { context, print } = roomContext({ state: [CREATED_BY_ME] });

    const outcome = await command.run('  present day, present time  ', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent).toStrictEqual([
      { method: 'PUT', path: SET, body: { topic: 'present day, present time' } },
    ]);
    expect(print).toHaveBeenCalledExactlyOnceWith('Topic set');
  });

  it('prints the current topic without sending anything', async () => {
    const sent = homeserver();
    const { context, print } = roomContext({
      state: [stateEvent('$t', 'm.room.topic', { topic: 'serial experiments' })],
    });

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent).toStrictEqual([]);
    expect(print).toHaveBeenCalledExactlyOnceWith('Topic: serial experiments');
  });

  it('prints that the room has no topic', async () => {
    const { context, print } = roomContext({ state: [] });

    await command.run('', context);

    expect(print).toHaveBeenCalledExactlyOnceWith('This room has no topic');
  });

  it('sends nothing and says why when the room asks more power than the user has', async () => {
    const sent = homeserver();
    const { context } = roomContext({
      state: [levels({ events: { 'm.room.topic': 75 }, users: { [ME]: 50 } })],
    });

    const outcome = await command.run('new topic', context);

    expect(sent).toStrictEqual([]);
    expect(outcome).toStrictEqual({
      ok: false,
      message: "You can't /topic in this room: it needs power level 75 and you have 50",
    });
  });

  it('prints the server refusal as one line', async () => {
    homeserver(403, { errcode: 'M_FORBIDDEN', error: 'No way' });
    const { context, print } = roomContext({ state: [CREATED_BY_ME] });

    const outcome = await command.run('new topic', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'The server refused /topic: No way' });
    expect(print).not.toHaveBeenCalled();
  });

  it('is refused outside a room window, setting or reading', async () => {
    const sent = homeserver();
    const refused = { ok: false, message: 'This works only in a Matrix room window' };

    await expect(command.run('new topic', fakeCommandContext())).resolves.toStrictEqual(refused);
    await expect(command.run('', fakeCommandContext())).resolves.toStrictEqual(refused);
    expect(sent).toStrictEqual([]);
  });
});
