/**
 * Tests for the body `/away` and `/back` share: the Matrix account of the
 * active window is refused when there is none, when its instance has no
 * Matrix, and when it was signed in without Matrix; otherwise the presence
 * goes to the context's setter and the command prints what happened, or fails
 * with the setter's message.
 */
import { describe, expect, it, vi } from 'vitest';

import { runPresence } from './matrixPresence';
import { LAIN_KEY, presenceContext } from '../test/presenceContext';

describe(runPresence, () => {
  it('sets the presence of the account of the active window and prints the line', async () => {
    const context = presenceContext({ signedIn: true, capability: true, identity: true });

    const outcome = await runPresence(context, { presence: 'unavailable' }, 'done');

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.setMatrixPresence).toHaveBeenCalledWith(LAIN_KEY, { presence: 'unavailable' });
    expect(context.print).toHaveBeenCalledWith('done');
  });

  it('is refused when nobody is signed in', async () => {
    const context = presenceContext({ signedIn: false, capability: true, identity: true });

    const outcome = await runPresence(context, { presence: 'online' }, 'done');

    expect(outcome).toStrictEqual({ ok: false, message: 'Not logged in. Type /connect' });
    expect(context.setMatrixPresence).not.toHaveBeenCalled();
  });

  it("is refused with the reason when the account's instance has no Matrix", async () => {
    const context = presenceContext({ signedIn: true, capability: false, identity: true });

    const outcome = await runPresence(context, { presence: 'online' }, 'done');

    expect(outcome).toStrictEqual({
      ok: false,
      message: "@lain@wired.example's server (Wired) doesn't offer Matrix",
    });
    expect(context.setMatrixPresence).not.toHaveBeenCalled();
  });

  it('is refused when the account was signed in without Matrix', async () => {
    const context = presenceContext({ signedIn: true, capability: true, identity: false });

    const outcome = await runPresence(context, { presence: 'online' }, 'done');

    expect(outcome).toStrictEqual({
      ok: false,
      message:
        'Matrix is unavailable for @lain@wired.example; it is signed in without it. Type /matrix enable to try again.',
    });
    expect(context.setMatrixPresence).not.toHaveBeenCalled();
  });

  it('fails with the setter message and prints nothing when the presence was not set', async () => {
    const context = presenceContext({ signedIn: true, capability: true, identity: true });
    vi.mocked(context.setMatrixPresence).mockResolvedValue('Matrix error M_FORBIDDEN: no');

    const outcome = await runPresence(context, { presence: 'online' }, 'done');

    expect(outcome).toStrictEqual({ ok: false, message: 'Matrix error M_FORBIDDEN: no' });
    expect(context.print).not.toHaveBeenCalled();
  });
});
