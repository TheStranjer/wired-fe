/**
 * The body `/away` and `/back` share (WFE-378, decision 6): the Matrix account
 * of the active window, the `matrix` gate, and one presence change through the
 * context. The commands only say what to set and what to print.
 */
import { NOT_LOGGED_IN, OK, fail } from './outcome';
import type { PresenceSetter } from './presenceTypes';
import type { CommandContext, CommandOutcome } from './types';
import { requireFeature } from '../capabilities/requireFeature';
import { t } from '../i18n/translate';
import { accountByKey, windowAccountKey } from '../state/selectors';
import { activeWindow } from '../windows/model';

/**
 * Sets the presence of the account the active window acts as, then prints
 * {@link printed}. Refused without an account, without the `matrix`
 * capability, and for an account signed in without Matrix.
 */
export async function runPresence(
  context: CommandContext,
  update: Parameters<PresenceSetter>[1],
  printed: string,
): Promise<CommandOutcome> {
  const { state } = context;
  const account = accountByKey(state, windowAccountKey(state, activeWindow(state.windows).id));
  if (account === null) {
    return NOT_LOGGED_IN;
  }
  const gate = requireFeature(context, account.key, 'matrix');
  if (!gate.ok) {
    return fail(gate.error);
  }
  if (account.matrix === undefined || account.matrix === null) {
    return fail(t('accounts.matrix_unavailable', { handle: account.handle, enable: 'enable' }));
  }
  const error = await context.setMatrixPresence(account.key, update);
  if (error !== null) {
    return fail(error);
  }
  context.print(printed);
  return OK;
}
