/**
 * The one status line a Matrix account's machine earns (WFE-364): when it
 * opens, when an earlier device's keys were removed, when another tab holds
 * it, and when it will not open. The line is translated at the moment it is
 * made.
 */
import type { SettledState } from './machineEntry';
import { t } from '../../i18n/translate';
import type { LineLevel } from '../../state/buffer';

/** A client line: how loud it is and what it says. */
export type MachineLine = { readonly level: LineLevel; readonly text: string };

/** The line for the account {@link handle}'s machine reaching {@link state}. */
export function machineLine(state: SettledState, handle: string): MachineLine {
  switch (state) {
    case 'open':
      return { level: 'info', text: t('matrix.crypto_open', { handle }) };
    case 'reset':
      return { level: 'warn', text: t('matrix.crypto_store_reset', { handle }) };
    case 'lockedElsewhere':
      return { level: 'warn', text: t('matrix.crypto_locked') };
    case 'failed':
      return { level: 'warn', text: t('matrix.crypto_failed', { handle }) };
  }
}
