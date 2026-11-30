/**
 * The sign-out of one account for `/account logout` (WFE-394): before an
 * account with Matrix leaves, a check whether that would lose encrypted
 * history; when it would, the command prints the warning and its choices and
 * signs nobody out. Signing out anyway (`/account logout <account> anyway`),
 * or an account with recovery and a key backup, goes through: the Matrix
 * device is logged out and its crypto store deleted, the token is revoked on
 * the instance (a refusal is a warning, never a stop), the account is
 * forgotten and its windows closed.
 */

import { OK } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';
import { getOrRegisterApp } from '../accounts/appCache';
import { redirectUriFor } from '../accounts/callback';
import { type ApiError, describeApiError } from '../api/errors';
import { revokeToken } from '../api/oauth';
import { t } from '../i18n/translate';

/** The word after the account that signs out without asking. */
export const ANYWAY = 'anyway';

/** The warning that revoking the token failed with {@link error}. */
function revokeFailed(error: ApiError): string {
  return t('commands.defs.account.revoke_failed', { reason: describeApiError(error) });
}

/** Revoke {@link account}'s token as well as the instance will allow. */
async function revokeQuietly(account: StoredAccount, context: CommandContext): Promise<void> {
  const app = await getOrRegisterApp(context.stores.apps, {
    origin: account.origin,
    redirectUri: redirectUriFor(context.page),
    appName: context.config.appName,
  });
  if (!app.ok) {
    context.print(revokeFailed(app.error), 'warn');
    return;
  }
  const revoked = await revokeToken(account.origin, { app: app.value, token: account.token });
  if (!revoked.ok) {
    context.print(revokeFailed(revoked.error), 'warn');
  }
}

/** Close every window owned by the account with {@link key}. */
function closeWindowsOf(context: CommandContext, key: string): void {
  for (const win of context.windows.windows) {
    if (win.ref.accountKey === key) {
      context.dispatchWindows({ type: 'close', id: win.id });
    }
  }
}

/** The warning that signing {@link account} out would lose encrypted history, and what to do about it. */
function warnAboutHistory(account: StoredAccount, context: CommandContext): void {
  context.print(t('commands.defs.account.history_warning'), 'warn');
  context.print(
    t('commands.defs.account.history_options', { handle: account.handle, word: ANYWAY }),
  );
}

/** Leave Matrix on {@link account}: server logout and crypto store, with a warning when the store stays. */
async function leaveMatrix(account: StoredAccount, context: CommandContext): Promise<void> {
  if (!(await context.matrixSignOut.leave(account.key))) {
    context.print(t('commands.defs.account.store_kept', { handle: account.handle }), 'warn');
  }
}

/**
 * Sign {@link account} out. An account with Matrix whose history would be lost
 * stops at the warning unless {@link confirmed}; otherwise it leaves Matrix,
 * is revoked, forgotten, told to the reducer, its windows closed, and the
 * reader told.
 */
export async function logoutAccount(
  account: StoredAccount,
  confirmed: boolean,
  context: CommandContext,
): Promise<CommandOutcome> {
  const hasMatrix = (account.matrix ?? null) !== null;
  if (hasMatrix && !confirmed && (await context.matrixSignOut.risk(account.key))) {
    warnAboutHistory(account, context);
    return OK;
  }
  if (hasMatrix) {
    await leaveMatrix(account, context);
  }
  await revokeQuietly(account, context);
  context.stores.accounts.remove(account.key);
  context.stores.sync.forget(account.key);
  context.dispatch({
    type: 'accounts',
    accounts: context.stores.accounts.list(),
    activeKey: context.stores.accounts.activeKey(),
  });
  closeWindowsOf(context, account.key);
  context.print(t('commands.defs.account.logged_out', { handle: account.handle }));
  return OK;
}
