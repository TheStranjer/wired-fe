/**
 * The status line a key-backup state earns (WFE-397), translated at the moment
 * it is made. Only the states the reader can act on say anything: a backup
 * whose key secret storage lacks, and a setup that failed.
 */
import type { BackupStatus } from './backupStore';
import { t } from '../../i18n/translate';
import type { LineLevel } from '../../state/buffer';

/** A client line: how loud it is and what it says. */
type BackupLine = { readonly level: LineLevel; readonly text: string };

/** The line for the account {@link handle} reaching {@link status}; null when the state needs none. */
export function backupLine(status: BackupStatus, handle: string): BackupLine | null {
  switch (status) {
    case 'missingKey':
      return { level: 'warn', text: t('matrix.backup_missing_key', { handle }) };
    case 'error':
      return { level: 'warn', text: t('matrix.backup_error', { handle }) };
    case 'off':
    case 'enabled':
      return null;
  }
}
