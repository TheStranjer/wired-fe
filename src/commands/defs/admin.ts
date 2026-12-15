/**
 * `/admin` (decisions 6 and 29): administer Connected on the active account's
 * server. It acts for the active account, never the posting one, because
 * administration is per instance. A role that is unknown or false is asked for
 * again; an admin whose token lacks the admin scopes signs in once more to get
 * them, which navigates away; one with them gets the admin window. It exists
 * only where the server has `connectedSettings` (decision 5).
 */

import { hasAdminScopes, isAdmin } from '../../accounts/accountRole';
import type { StoredAccount } from '../../accounts/accountStore';
import { verifyCredentials } from '../../api/endpoints/accountRead';
import { type ApiError, describeApiError } from '../../api/errors';
import { t } from '../../i18n/translate';
import { type Result, ok } from '../../lib/result';
import { accountWindowOpen } from '../../state/accountWindow';
import { activeAccount } from '../../state/selectors';
import { startAdminLogin } from '../connectLogin';
import { placedRun } from '../openWindowRun';
import { NOT_LOGGED_IN, OK, fail } from '../outcome';
import { IN_FLAG } from '../placementFlag';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** Whether the server says {@link account} is an admin now; its answer is stored and announced. */
async function recheckRole(
  account: StoredAccount,
  context: CommandContext,
): Promise<Result<boolean, ApiError>> {
  const verified = await verifyCredentials(account);
  if (!verified.ok) {
    return verified;
  }
  const role = {
    isAdmin: verified.value.pleroma?.is_admin ?? false,
    isModerator: verified.value.pleroma?.is_moderator ?? false,
  };
  const { accounts } = context.stores;
  accounts.updateRole(account.key, role);
  context.dispatch({
    type: 'accounts',
    accounts: accounts.list(),
    activeKey: accounts.activeKey(),
  });
  return ok(role.isAdmin);
}

/** Sign {@link account} in again asking for the admin scopes. */
async function authorize(account: StoredAccount, context: CommandContext): Promise<CommandOutcome> {
  context.print(t('commands.defs.admin.authorizing', { origin: account.origin }));
  const started = await startAdminLogin(context, account.origin);
  if (started.ok) {
    return OK;
  }
  const error = describeApiError(started.error);
  return fail(t('commands.defs.admin.authorize_failed', { error }));
}

/** What a known admin gets: the admin scopes first when the token lacks them. */
async function administer(
  account: StoredAccount,
  context: CommandContext,
): Promise<CommandOutcome> {
  if (!hasAdminScopes(account)) {
    return await authorize(account, context);
  }
  context.dispatchWindows(accountWindowOpen('admin', account, context.state.activeAccountKey));
  return OK;
}

/**
 * Check that the active account is an admin, then administer: open the admin
 * window, placed by `--in`. Other arguments are ignored.
 */
const run = placedRun(async (_args: string, context: CommandContext): Promise<CommandOutcome> => {
  const account = activeAccount(context.state);
  if (account === null) {
    return NOT_LOGGED_IN;
  }
  const admin = isAdmin(account) ? ok(true) : await recheckRole(account, context);
  if (!admin.ok) {
    const error = describeApiError(admin.error);
    return fail(t('commands.defs.admin.check_failed', { error }));
  }
  if (!admin.value) {
    return fail(t('commands.defs.admin.not_admin', { handle: `@${account.handle}` }));
  }
  return await administer(account, context);
});

/** The `/admin` definition. */
export const command: CommandDefinition = {
  name: 'admin',
  get usage(): string {
    return t('commands.defs.admin.usage');
  },
  get summary(): string {
    return t('commands.defs.admin.summary');
  },
  requires: 'connectedSettings',
  run,
  flags: [IN_FLAG],
};
