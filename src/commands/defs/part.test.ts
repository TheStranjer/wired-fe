/**
 * Tests for `/part` (WFE-372): in a room window it leaves that room, with the
 * line as the reason, and closes the window; elsewhere it leaves the room an
 * alias or an id names, and closes the window that shows it; an alias of a
 * room the account is not in, a bad line, a server refusal, nobody signed in
 * and an instance without Matrix are refused.
 */
import { describe, expect, it } from 'vitest';

import { command } from './part';
import { type AppState, initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { fakeCommandContext } from '../../test/commandContext';
import { contextOn, homeserver, roomContext } from '../../test/roomCommand';
import { ACCOUNT, ROOM_WINDOW, roomDesk, roomSync, stateEvent } from '../../test/roomWindow';
import { STATUS_WINDOW_ID } from '../../windows/model';

const LEAVE = '/v3/rooms/!room%3Awired.example/leave';

/** lain's room desk with the status window focused and the room announcing an alias. */
function elsewhere(): AppState {
  const state = roomDesk(
    roomSync({
      state: [stateEvent('$a', 'm.room.canonical_alias', { alias: '#lain:wired.example' })],
    }),
  );
  return { ...state, windows: { ...state.windows, activeId: STATUS_WINDOW_ID } };
}

describe('/part', () => {
  it('requires the matrix capability and is also /leave', () => {
    expect(command.requires).toBe('matrix');
    expect(command.aliases).toStrictEqual(['leave']);
  });

  it('leaves the room of the focused room window and closes the window', async () => {
    const sent = homeserver();
    const { context, print } = roomContext({});

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent).toStrictEqual([{ method: 'POST', path: LEAVE, body: {} }]);
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith({
      type: 'close',
      id: ROOM_WINDOW,
    });
    expect(print).toHaveBeenCalledExactlyOnceWith('Left !room:wired.example');
  });

  it('gives the argument in a room window as the reason', async () => {
    const sent = homeserver();
    const { context } = roomContext({});

    await command.run(' gone fishing ', context);

    expect(sent).toStrictEqual([{ method: 'POST', path: LEAVE, body: { reason: 'gone fishing' } }]);
  });

  it('leaves the room an alias names from any window, with a reason, and closes its window', async () => {
    const sent = homeserver();
    const { context, print } = contextOn(elsewhere());

    const outcome = await command.run('#lain:wired.example so long', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent).toStrictEqual([{ method: 'POST', path: LEAVE, body: { reason: 'so long' } }]);
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith({
      type: 'close',
      id: ROOM_WINDOW,
    });
    expect(print).toHaveBeenCalledExactlyOnceWith('Left #lain:wired.example');
  });

  it('leaves the room an id names, even one the account only has an invite to', async () => {
    const sent = homeserver();
    const { context } = contextOn(elsewhere());

    await command.run('!invited:wired.example', context);

    expect(sent).toStrictEqual([
      { method: 'POST', path: '/v3/rooms/!invited%3Awired.example/leave', body: {} },
    ]);
  });

  it('sends nothing for an alias of a room the account is not in', async () => {
    const sent = homeserver();
    const { context } = contextOn(elsewhere());

    const outcome = await command.run('#other:wired.example', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'You are not in #other:wired.example' });
    expect(sent).toStrictEqual([]);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('shows the usage outside a room window with no room, and refuses a word that is no room', async () => {
    const sent = homeserver();
    const { context } = contextOn(elsewhere());

    await expect(command.run('', context)).resolves.toStrictEqual({
      ok: false,
      message: 'Usage: /part [reason] in a room window, else /part <#alias|!id> [reason]',
    });
    await expect(command.run('lobby', context)).resolves.toMatchObject({ ok: false });
    expect(sent).toStrictEqual([]);
  });

  it('prints the server refusal as one line and keeps the window', async () => {
    homeserver(403, { errcode: 'M_FORBIDDEN', error: 'No way' });
    const { context, print } = roomContext({});

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'The server refused /part: No way' });
    expect(context.dispatchWindows).not.toHaveBeenCalled();
    expect(print).not.toHaveBeenCalled();
  });

  it('is refused with nobody signed in and for an instance without Matrix', async () => {
    const sent = homeserver();
    const signedIn = appReducer(initialAppState(), {
      type: 'accounts',
      accounts: [ACCOUNT],
      activeKey: ACCOUNT.key,
    });

    await expect(command.run('', fakeCommandContext())).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });
    await expect(command.run('', contextOn(signedIn).context)).resolves.toStrictEqual({
      ok: false,
      message: "@lain@wired.example's server doesn't offer Matrix",
    });
    expect(sent).toStrictEqual([]);
  });
});
