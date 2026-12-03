/**
 * Tests for `/upgrade` (WFE-413): the power check that sends nothing, the
 * confirmation line an unconfirmed upgrade prints, the upgrade call with the
 * version given or the server's default, the replacement room's window, and
 * the lines for the server's refusals.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { command } from './upgrade';
import { roomAwaited } from '../../state/matrixPending';
import { roomWindowOpen } from '../../state/roomsWindow';
import { CREATED_BY_ME, levels, roomContext } from '../../test/roomCommand';
import { ACCOUNT, ME } from '../../test/roomWindow';
import { server } from '../../test/server';
import { STATUS_WINDOW_ID } from '../../windows/model';

const NEW_ROOM = '!new:wired.example';
const BASE = 'https://wired.example/_matrix/client/v3';

/** A homeserver whose default room version is {@link version} and that answers an upgrade with {@link answer}; the bodies of the upgrades it received. */
function homeserver(
  answer: { readonly status: number; readonly body: Record<string, unknown> },
  version = '11',
): { readonly upgrades: unknown[]; readonly capabilities: { calls: number } } {
  const upgrades: unknown[] = [];
  const capabilities = { calls: 0 };
  server.use(
    http.get(`${BASE}/capabilities`, () => {
      capabilities.calls += 1;
      return HttpResponse.json({ capabilities: { 'm.room_versions': { default: version } } });
    }),
    http.post(`${BASE}/rooms/:roomId/upgrade`, async ({ request, params }) => {
      upgrades.push({ roomId: params['roomId'], body: await request.json() });
      return HttpResponse.json(answer.body, { status: answer.status });
    }),
  );
  return { upgrades, capabilities };
}

const OK_ANSWER = { status: 200, body: { replacement_room: NEW_ROOM } };

describe('/upgrade', () => {
  it('requires the matrix capability', () => {
    expect(command.requires).toBe('matrix');
  });

  it('describes itself from the catalog', () => {
    expect(command.summary).toBe('Upgrade the Matrix room of this window to a new room version');
    expect(command.usage).toMatch(/^\/upgrade /u);
  });

  it.each([
    ['', '/upgrade confirm'],
    ['12', '/upgrade 12 confirm'],
  ])('only asks for confirmation of %j and sends nothing', async (line, typed) => {
    const sent = homeserver(OK_ANSWER);
    const { context, print } = roomContext({ state: [CREATED_BY_ME] });

    const outcome = await command.run(line, context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(print).toHaveBeenCalledExactlyOnceWith(
      `Upgrading replaces this room with a new one and cannot be undone. Type ${typed} to go ahead`,
      'warn',
    );
    expect(sent.upgrades).toStrictEqual([]);
    expect(sent.capabilities.calls).toBe(0);
  });

  it('upgrades to the version given and opens the replacement', async () => {
    const sent = homeserver(OK_ANSWER);
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    const outcome = await command.run('12 confirm', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent.upgrades).toStrictEqual([
      { roomId: '!room:wired.example', body: { new_version: '12' } },
    ]);
    expect(sent.capabilities.calls).toBe(0);
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(
      roomWindowOpen(ACCOUNT.key, NEW_ROOM, NEW_ROOM),
    );
    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith(roomAwaited(ACCOUNT.key, NEW_ROOM));
  });

  it("upgrades to the server's default version without one", async () => {
    const sent = homeserver(OK_ANSWER, '10');
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    await command.run('confirm', context);

    expect(sent.capabilities.calls).toBe(1);
    expect(sent.upgrades).toStrictEqual([
      { roomId: '!room:wired.example', body: { new_version: '10' } },
    ]);
  });

  it('places the replacement as --in says', async () => {
    homeserver(OK_ANSWER);
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    await command.run('confirm --in float', context);

    expect(context.dispatch).toHaveBeenLastCalledWith({
      type: 'openPlaced',
      action: roomWindowOpen(ACCOUNT.key, NEW_ROOM, NEW_ROOM),
      placement: 'float',
    });
  });

  it('sends nothing, not even a confirmation, when the room asks more power than the user has', async () => {
    const sent = homeserver(OK_ANSWER);
    const { context, print } = roomContext({
      state: [levels({ events: { 'm.room.tombstone': 100 }, users: { [ME]: 50 } })],
    });

    const outcome = await command.run('confirm', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: "You can't /upgrade in this room: it needs power level 100 and you have 50",
    });
    expect(print).not.toHaveBeenCalled();
    expect(sent.upgrades).toStrictEqual([]);
    expect(sent.capabilities.calls).toBe(0);
  });

  it('prints one line for an unsupported room version', async () => {
    homeserver({
      status: 400,
      body: { errcode: 'M_UNSUPPORTED_ROOM_VERSION', error: 'Unknown room version 3' },
    });
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    await expect(command.run('3 confirm', context)).resolves.toStrictEqual({
      ok: false,
      message: 'The server does not support that room version (Unknown room version 3)',
    });
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('prints the server refusal as one line', async () => {
    homeserver({ status: 403, body: { errcode: 'M_FORBIDDEN', error: 'No tombstone for you' } });
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    await expect(command.run('11 confirm', context)).resolves.toStrictEqual({
      ok: false,
      message: 'The server refused /upgrade: No tombstone for you',
    });
  });

  it('words a failure to reach the server as the status window does', async () => {
    server.use(http.post(`${BASE}/rooms/:roomId/upgrade`, () => HttpResponse.error()));
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    const outcome = await command.run('11 confirm', context);

    expect(outcome.ok).toBe(false);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('stops when the default version cannot be read', async () => {
    const sent = homeserver(OK_ANSWER);
    server.use(http.get(`${BASE}/capabilities`, () => HttpResponse.error()));
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    const outcome = await command.run('confirm', context);

    expect(outcome.ok).toBe(false);
    expect(sent.upgrades).toStrictEqual([]);
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it.each(['11 12', '11 12 confirm'])('refuses %j with the usage', async (line) => {
    const { context } = roomContext({ state: [CREATED_BY_ME] });

    const outcome = await command.run(line, context);

    expect(outcome.ok).toBe(false);
    expect(outcome.ok ? '' : outcome.message).toContain('Usage: /upgrade');
  });

  it('is refused outside a room window', async () => {
    const { context } = roomContext({ state: [CREATED_BY_ME] });
    const windows = { ...context.state.windows, activeId: STATUS_WINDOW_ID };
    const status = { ...context.state, windows };

    const outcome = await command.run('confirm', { ...context, state: status, windows });

    expect(outcome).toStrictEqual({
      ok: false,
      message: 'This works only in a Matrix room window',
    });
  });
});
