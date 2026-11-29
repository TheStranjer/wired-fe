/**
 * Tests for `/verify` (WFE-400): each argument form asks the right
 * verification of the window's account, a user's direct room is reused or
 * made (and never opened), the session's window opens as placed (a float by
 * default), and a machine that is not open, a refused request, a user who
 * cannot be reached and a missing account each give one line.
 */
import { describe, expect, it, vi } from 'vitest';

import { command } from './verify';
import { initialAppState } from '../../state/appState';
import { verificationWindowOpen } from '../../state/verificationWindow';
import { fakeCommandContext } from '../../test/commandContext';
import { BOB, DIRECT_PATH, NEW_ROOM, serve, withoutIdentity } from '../../test/matrixQuery';
import { ACCOUNT, ME, ROOM_ID, roomDesk, roomSync } from '../../test/roomWindow';
import type { CommandContext } from '../types';

/** The session the request makes. */
const SESSION = 'session-7';

/** A context on lain's desk whose verification calls answer as given; `start` succeeds for {@link user}. */
function contextFor(
  user: string,
  verify: Partial<CommandContext['verify']> = {},
  state = roomDesk(roomSync({})),
): CommandContext {
  const base = fakeCommandContext({ state, windows: state.windows });
  vi.mocked(base.verify.start).mockResolvedValue({ ok: true, sessionId: SESSION, user });
  return { ...base, verify: { ...base.verify, ...verify } };
}

/** The window the session opens. */
const OPENED = verificationWindowOpen(ACCOUNT.key, SESSION, BOB);

describe('/verify', () => {
  it("asks all the account's other devices without an argument and opens the session window", async () => {
    const context = contextFor(ME);

    const outcome = await command.run('--in here', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.verify.start).toHaveBeenCalledExactlyOnceWith(ACCOUNT.key, {
      kind: 'own',
      deviceId: null,
    });
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(
      verificationWindowOpen(ACCOUNT.key, SESSION, ME),
    );
  });

  it('asks one own device by its id', async () => {
    const context = contextFor(ME);

    await command.run('ABCDEFGH --in here', context);

    expect(context.verify.start).toHaveBeenCalledExactlyOnceWith(ACCOUNT.key, {
      kind: 'own',
      deviceId: 'ABCDEFGH',
    });
  });

  it("takes the account's own user id for all its devices", async () => {
    const context = contextFor(ME);

    await command.run(`${ME} --in here`, context);

    expect(context.verify.start).toHaveBeenCalledExactlyOnceWith(ACCOUNT.key, {
      kind: 'own',
      deviceId: null,
    });
  });

  it('opens the session window as a float by default', async () => {
    const context = contextFor(ME);

    await command.run('', context);

    expect(context.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'openPlaced',
      action: verificationWindowOpen(ACCOUNT.key, SESSION, ME),
      placement: 'float',
    });
  });

  it('asks a user in the joined direct room it already has, creating nothing', async () => {
    const sent = serve({ direct: { status: 200, body: { [BOB]: [ROOM_ID] } } });
    const context = contextFor(BOB);

    const outcome = await command.run(`${BOB} --in here`, context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(sent.map(({ method, path }) => `${method} ${path}`)).toStrictEqual([
      `GET ${DIRECT_PATH}`,
    ]);
    expect(context.verify.start).toHaveBeenCalledExactlyOnceWith(ACCOUNT.key, {
      kind: 'user',
      userId: BOB,
      roomId: ROOM_ID,
    });
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(OPENED);
  });

  it('creates the direct room when there is none, and opens only the session window', async () => {
    const sent = serve({
      direct: { status: 404, body: { errcode: 'M_NOT_FOUND', error: 'none' } },
    });
    const context = contextFor(BOB);

    await command.run(`${BOB} --in here`, context);

    expect(sent.map(({ method, path }) => `${method} ${path}`)).toStrictEqual([
      `GET ${DIRECT_PATH}`,
      'POST /v3/createRoom',
      `PUT ${DIRECT_PATH}`,
    ]);
    expect(context.verify.start).toHaveBeenCalledExactlyOnceWith(ACCOUNT.key, {
      kind: 'user',
      userId: BOB,
      roomId: NEW_ROOM,
    });
    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith(OPENED);
  });

  it('says why the direct room could not be made and asks nothing', async () => {
    serve({ create: { status: 404, body: { errcode: 'M_NOT_FOUND', error: 'no profile' } } });
    const context = contextFor(BOB);

    const outcome = await command.run(`${BOB} --in here`, context);

    expect(outcome).toStrictEqual({ ok: false, message: `No Matrix user ${BOB}` });
    expect(context.verify.start).not.toHaveBeenCalled();
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('refuses a user when the account has no Matrix identity', async () => {
    const context = contextFor(BOB, {}, withoutIdentity());

    const outcome = await command.run(BOB, context);

    expect(outcome).toStrictEqual({ ok: false, message: 'Your Matrix account is not ready yet' });
    expect(context.verify.start).not.toHaveBeenCalled();
  });

  it('says so, and does nothing else, when the machine is not open', async () => {
    const sent = serve({});
    const refusal = vi.fn(() => 'Encryption is active in another tab');
    const context = contextFor(BOB, { refusal });

    const outcome = await command.run(BOB, context);

    expect(outcome).toStrictEqual({ ok: false, message: 'Encryption is active in another tab' });
    expect(refusal).toHaveBeenCalledExactlyOnceWith(ACCOUNT.key);
    expect(sent).toStrictEqual([]);
    expect(context.verify.start).not.toHaveBeenCalled();
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('says why the request did not start and opens no window', async () => {
    const context = contextFor(ME);
    vi.mocked(context.verify.start).mockResolvedValue({ ok: false, message: 'Not known yet' });

    const outcome = await command.run('', context);

    expect(outcome).toStrictEqual({ ok: false, message: 'Not known yet' });
    expect(context.dispatch).not.toHaveBeenCalled();
    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });

  it('gives the usage for more than one word', async () => {
    const context = contextFor(ME);

    const outcome = await command.run('ONE TWO', context);

    expect(outcome).toStrictEqual({
      ok: false,
      message: 'Usage: /verify [device | @user:server]',
    });
    expect(context.verify.start).not.toHaveBeenCalled();
  });

  it('is refused when nobody is signed in', async () => {
    const state = initialAppState();
    const context = fakeCommandContext({ state, windows: state.windows });

    const outcome = await command.run('', context);

    expect(outcome.ok).toBe(false);
    expect(context.verify.start).not.toHaveBeenCalled();
  });

  it('needs the matrix capability', () => {
    expect(command.requires).toBe('matrix');
    expect(command.usage).toBe('/verify [device | @user:server]');
    expect(command.summary).toBe('Verify one of your devices, all of them, or another Matrix user');
  });
});
