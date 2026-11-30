/**
 * Where an account stands with its server-side key backup (WFE-397): one
 * {@link BackupStatus} per account, and the listeners that hear it change.
 * The setup (./backup) writes it; the status lines and the upload triggers
 * read it. A listener that throws is skipped, so one broken subscriber never
 * stops the others.
 */

/**
 * The account's key backup:
 * - `off`: not set up on this device;
 * - `enabled`: this device uploads its room keys to the server's backup;
 * - `missingKey`: the server has a backup whose key secret storage does not
 *   hold, so it was made by another client and this one leaves it alone;
 * - `error`: something failed on the way.
 */
export type BackupStatus = 'off' | 'enabled' | 'missingKey' | 'error';

/** Hears that the account {@link accountKey} reached {@link status}. */
type Listener = (accountKey: string, status: BackupStatus) => void;

/** The status of each account that has one. */
const STATUSES = new Map<string, BackupStatus>();

/** Who hears about changes. */
const LISTENERS = new Set<Listener>();

/** The backup status of {@link accountKey}; `off` until it is set up. */
export function backupStatus(accountKey: string): BackupStatus {
  return STATUSES.get(accountKey) ?? 'off';
}

/** Calls {@link listener} on every change of any account's status; the returned function stops it. */
export function onBackupChange(listener: Listener): () => void {
  LISTENERS.add(listener);
  return () => {
    LISTENERS.delete(listener);
  };
}

/** Sets the status of {@link accountKey}; listeners hear it only when it differs from the current one. */
export function setBackupStatus(accountKey: string, status: BackupStatus): void {
  if (backupStatus(accountKey) === status) {
    return;
  }
  STATUSES.set(accountKey, status);
  for (const listener of LISTENERS) {
    try {
      listener(accountKey, status);
    } catch {
      // A broken listener must not stop the ones after it.
    }
  }
}
