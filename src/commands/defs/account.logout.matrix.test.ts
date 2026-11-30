/**
 * Tests for `/account logout` on an account with Matrix (WFE-394): the warning
 * about lost encrypted history shown or skipped by what the Matrix layer
 * reports, cancelling (doing nothing) keeping the session, `anyway` signing
 * out and leaving Matrix, and the warning when another tab keeps the store.
 */
import { describe, expect, it, vi } from 'vitest';

import { command } from './account';
import { LAIN, ORIGIN, keyOf, serveRevoke, signedIn } from '../../test/accountWindows';
import type { CommandContext } from '../types';

const WARNING =
  'You will lose access to encrypted messages unless you have set up recovery or have another verified session';

/** lain signed in with a Matrix identity, the Matrix layer saying {@link risky}. */
function matrixLain(risky: boolean): CommandContext {
  const context = signedIn([LAIN]);
  context.stores.accounts.add({
    origin: ORIGIN,
    accountId: '1',
    handle: LAIN,
    token: `token-${LAIN}`,
    refreshToken: null,
    expiresAt: null,
    matrix: { userId: '@lain:wired.example', deviceId: 'ABCDEFGHIJ' },
  });
  vi.mocked(context.matrixSignOut.risk).mockResolvedValue(risky);
  return context;
}

describe('/account logout with Matrix', () => {
  it('warns and keeps the session when history would be lost', async () => {
    const context = matrixLain(true);

    const outcome = await command.run('logout', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.print).toHaveBeenCalledWith(WARNING, 'warn');
    expect(context.print).toHaveBeenCalledWith(
      'Set up recovery first, or sign out anyway with /account logout @lain@wired.example anyway. Doing nothing cancels.',
    );
    expect(context.matrixSignOut.risk).toHaveBeenCalledWith(keyOf(1));
  });

  it('keeps the session when cancelled by doing nothing', async () => {
    const context = matrixLain(true);

    await command.run('logout', context);

    expect(context.stores.accounts.list()).toHaveLength(1);
    expect(context.matrixSignOut.leave).not.toHaveBeenCalled();
    expect(context.dispatch).not.toHaveBeenCalled();
  });

  it('signs out without asking when recovery and a backup are in place', async () => {
    serveRevoke();
    const context = matrixLain(false);

    await command.run('logout', context);

    expect(context.print).not.toHaveBeenCalledWith(WARNING, 'warn');
    expect(context.matrixSignOut.leave).toHaveBeenCalledWith(keyOf(1));
    expect(context.stores.accounts.list()).toStrictEqual([]);
  });

  it('leaves Matrix and signs out on "anyway" without asking', async () => {
    serveRevoke();
    const context = matrixLain(true);

    const outcome = await command.run('logout lain anyway', context);

    expect(outcome).toStrictEqual({ ok: true });
    expect(context.matrixSignOut.risk).not.toHaveBeenCalled();
    expect(context.matrixSignOut.leave).toHaveBeenCalledWith(keyOf(1));
    expect(context.stores.accounts.list()).toStrictEqual([]);
    expect(context.print).toHaveBeenCalledWith('Logged out @lain@wired.example');
  });

  it('takes "anyway" alone as the active account', async () => {
    serveRevoke();
    const context = matrixLain(true);

    await command.run('logout anyway', context);

    expect(context.stores.accounts.list()).toStrictEqual([]);
  });

  it('warns and still signs out when another tab keeps the crypto store', async () => {
    serveRevoke();
    const context = matrixLain(false);
    vi.mocked(context.matrixSignOut.leave).mockResolvedValue(false);

    await command.run('logout', context);

    expect(context.print).toHaveBeenCalledWith(
      'The encryption keys of @lain@wired.example were not deleted: another tab is using them',
      'warn',
    );
    expect(context.stores.accounts.list()).toStrictEqual([]);
  });

  it('does not touch Matrix for an account without it', async () => {
    serveRevoke();
    const context = signedIn([LAIN]);

    await command.run('logout', context);

    expect(context.matrixSignOut.risk).not.toHaveBeenCalled();
    expect(context.matrixSignOut.leave).not.toHaveBeenCalled();
    expect(context.stores.accounts.list()).toStrictEqual([]);
  });
});
