/**
 * Tests for `/join` (WFE-372): joining by alias and by room id (with `via`
 * servers), opening the window of a room the account is already in without a
 * request, the placement `--in` gives, one line for each of `M_FORBIDDEN`,
 * `M_NOT_FOUND` and `M_UNKNOWN`, the other failures as the status window words
 * them, and the refusals of a bad line, nobody signed in and an instance
 * without Matrix.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { command } from './join';
import { type AppState, initialAppState } from '../../state/appState';
import { roomAwaited } from '../../state/matrixPending';
import { appReducer } from '../../state/reducer';
import { roomWindowOpen } from '../../state/roomsWindow';
import { fakeCommandContext } from '../../test/commandContext';
import { ACCOUNT, ROOM_ID, roomDesk, roomSync, stateEvent } from '../../test/roomWindow';
import { server } from '../../test/server';
import { STATUS_WINDOW_ID } from '../../windows/model';
import type { CommandContext } from '../types';

const NEW_ROOM = '!new:wired.example';

/** The state of lain with her room joined and the status window focused. */
function desk(): AppState {
  const state = roomDesk(
    roomSync({
      state: [stateEvent('$a', 'm.room.canonical_alias', { alias: '#lain:wired.example' })],
    }),
  );
  return { ...state, windows: { ...state.windows, activeId: STATUS_WINDOW_ID } };
}

/** A context over {@link state}. */
function contextOf(state: AppState, overrides: Partial<CommandContext> = {}): CommandContext {
  return fakeCommandContext({ state, windows: state.windows, ...overrides });
}

/** Answers every join with {@link status} and {@link body}; the URLs it was asked for. */
function joinServer(status: number, body: unknown): URL[] {
  const urls: URL[] = [];
  server.use(
    http.post('https://wired.example/_matrix/client/v3/join/*', ({ request }) => {
      urls.push(new URL(request.url));
      return HttpResponse.json(body as Record<string, unknown>, { status });
    }),
  );
  return urls;
}

describe('/join', () => {
  it('requires the matrix capability', () => {
    expect(command.requires).toBe('matrix');
  });

  it('awaits the room it joined before opening its window', async () => {
    joinServer(200, { room_id: NEW_ROOM });
    const context = contextOf(desk());

    await command.run('#new:wired.example', context);

    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith(roomAwaited(ACCOUNT.key, NEW_ROOM));
    expect(context.dispatch).toHaveBeenCalledBefore(vi.mocked(context.dispatchWindows));
  });

  it('joins a room by its alias and opens its window', async () => {
    const urls = joinServer(200, { room_id: NEW_ROOM });
    const context = contextOf(desk());

    const outcome = await command.run('#new:wired.example', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(urls.map((url) => url.pathname)).toStrictEqual([
      '/_matrix/client/v3/join/%23new%3Awired.example',
    ]);
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(
      roomWindowOpen(ACCOUNT.key, NEW_ROOM, NEW_ROOM),
    );
  });

  it('joins a room by its id through the servers named after via', async () => {
    const urls = joinServer(200, { room_id: NEW_ROOM });
    const context = contextOf(desk());

    await command.run(`${NEW_ROOM} via one.example two.example`, context);

    expect(urls.map((url) => url.pathname)).toStrictEqual([
      '/_matrix/client/v3/join/!new%3Awired.example',
    ]);
    expect(urls[0]?.searchParams.getAll('via')).toStrictEqual(['one.example', 'two.example']);
  });

  it('only opens the window of a room the account is already in, by alias or by id', async () => {
    const urls = joinServer(200, { room_id: NEW_ROOM });
    const context = contextOf(desk());

    await command.run('#lain:wired.example', context);
    await command.run(ROOM_ID, context);

    expect(urls).toStrictEqual([]);
    expect(context.dispatch).not.toHaveBeenCalled();
    expect(context.dispatchWindows).toHaveBeenCalledTimes(2);
    expect(context.dispatchWindows).toHaveBeenLastCalledWith(
      roomWindowOpen(ACCOUNT.key, ROOM_ID, ROOM_ID),
    );
  });

  it('places the window as --in says', async () => {
    joinServer(200, { room_id: NEW_ROOM });
    const context = contextOf(desk());

    await command.run('#new:wired.example --in float', context);

    expect(context.dispatch).toHaveBeenLastCalledWith({
      type: 'openPlaced',
      action: roomWindowOpen(ACCOUNT.key, NEW_ROOM, NEW_ROOM),
      placement: 'float',
    });
  });

  it.each([
    ['M_FORBIDDEN', 'Could not join #new:wired.example: the server refused (No way)'],
    ['M_NOT_FOUND', 'Could not join #new:wired.example: no such room or alias (No way)'],
    ['M_UNKNOWN', 'Could not join #new:wired.example: the server could not do it (No way)'],
  ])('prints one line for %s and opens nothing', async (errcode, message) => {
    joinServer(400, { errcode, error: 'No way' });
    const context = contextOf(desk());

    const outcome = await command.run('#new:wired.example', context);

    expect(outcome).toStrictEqual({ ok: false, message });
    expect(context.dispatch).not.toHaveBeenCalled();
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('words any other failure as the status window does', async () => {
    const context = contextOf(desk());
    joinServer(400, { errcode: 'M_BAD_JSON', error: 'Nope' });

    await expect(command.run('#new:wired.example', context)).resolves.toStrictEqual({
      ok: false,
      message: 'Matrix error M_BAD_JSON: Nope',
    });

    server.use(
      http.post('https://wired.example/_matrix/client/v3/join/*', () => HttpResponse.error()),
    );
    const outcome = await command.run('#new:wired.example', context);

    expect(outcome.ok).toBe(false);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('refuses a line that is not a room, sending nothing', async () => {
    const urls = joinServer(200, { room_id: NEW_ROOM });

    await expect(command.run('lobby', contextOf(desk()))).resolves.toStrictEqual({
      ok: false,
      message: 'lobby is not a Matrix room alias or id (like #room:server or !id:server)',
    });
    expect(urls).toStrictEqual([]);
  });

  it('is refused with nobody signed in', async () => {
    await expect(command.run('#new:wired.example', fakeCommandContext())).resolves.toStrictEqual({
      ok: false,
      message: 'Not logged in. Type /connect',
    });
  });

  it('is refused for an instance that does not offer Matrix', async () => {
    const state = appReducer(initialAppState(), {
      type: 'accounts',
      accounts: [ACCOUNT],
      activeKey: ACCOUNT.key,
    });
    const urls = joinServer(200, { room_id: NEW_ROOM });
    const dispatch = vi.fn();

    const outcome = await command.run('#new:wired.example', contextOf(state, { dispatch }));

    expect(outcome).toStrictEqual({
      ok: false,
      message: "@lain@wired.example's server doesn't offer Matrix",
    });
    expect(urls).toStrictEqual([]);
  });
});
