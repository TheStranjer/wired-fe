/**
 * `/restorekeys` (WFE-398, decision 6, decision 20): download the active
 * account's backed-up room keys from its server-side key backup and import them,
 * so old encrypted messages decrypt. Progress and the final count are lines in
 * the status window. It exists only for an account whose instance has the
 * `matrix` capability, and says in one line why it cannot run (the backup is
 * off, a restore is already running, encryption is not running).
 */

import { t } from '../../i18n/translate';
import { accountByKey, windowAccountKey } from '../../state/selectors';
import { activeWindow } from '../../windows/model';
import { NOT_LOGGED_IN, OK, fail } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** Restores the keys of the active window's account. */
async function handle(_args: string, context: CommandContext): Promise<CommandOutcome> {
  const { state } = context;
  const account = accountByKey(state, windowAccountKey(state, activeWindow(state.windows).id));
  if (account === null) {
    return NOT_LOGGED_IN;
  }
  const refusal = await context.verify.restoreKeys(account.key);
  return refusal === null ? OK : fail(refusal);
}

/** The `/restorekeys` definition. */
export const command: CommandDefinition = {
  name: 'restorekeys',
  get usage(): string {
    return t('commands.defs.restorekeys.usage');
  },
  get summary(): string {
    return t('commands.defs.restorekeys.summary');
  },
  requires: 'matrix',
  run: handle,
};
