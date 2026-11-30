/**
 * Restoring room keys from the server-side key backup (WFE-398; spec "Server-side
 * key backups"). {@link restoreAll} fetches the backup of the machine's current
 * version (./restoreSource: whole when small, else room by room, rooms with
 * undecryptable events first), has the machine decrypt and import it
 * (./restoreImport), and after each room's import hands the imported sessions to
 * `hooks.retry` so the events waiting for them are decrypted again.
 * {@link restoreOne} does the same for a single session. Neither rejects: a
 * failure is a null result, and what was imported before it stays imported.
 */
import type { BackupTarget } from './backupKeys';
import { type BackupKey, type ImportResult, importSessions, withBackupKey } from './restoreImport';
import { type Source, fetchScope, sourceOf } from './restoreSource';

/** What a restore is told to do besides importing. */
export type RestoreHooks = {
  /** The rooms to ask for first, then the rest. */
  readonly rooms: readonly string[];
  /** Hears how many keys are done of how many. */
  readonly progress: (done: number, total: number) => void;
  /** Retries the events waiting for the imported sessions. */
  readonly retry: (sessions: ImportResult['sessions']) => Promise<void>;
};

/** What a restore came to. */
export type RestoreResult = { readonly imported: number; readonly failed: number };

/** The running sums of a restore. */
type Tally = { imported: number; failed: number; done: number };

/** What importing the rooms of one restore works with. */
type Run = {
  readonly target: BackupTarget;
  readonly backup: BackupKey;
  readonly source: Source;
  readonly tally: Tally;
  readonly hooks: RestoreHooks;
};

/** Imports the room {@link roomId} of the source of {@link run}; rejects when the server did not give it. */
async function importRoom(run: Run, roomId: string): Promise<void> {
  const { target, backup, source, tally, hooks } = run;
  const batch = await source.get(roomId);
  if (batch === null) {
    throw new Error('the backup could not be read');
  }
  const size = batch.get(roomId)?.size ?? 0;
  if (size === 0) {
    return;
  }
  const total = Math.max(source.total ?? 0, tally.done + size);
  const result = await importSessions({ machine: target.machine, backup }, batch, (done) => {
    hooks.progress(tally.done + done, total);
  });
  tally.imported += result.imported;
  tally.failed += result.failed;
  tally.done += result.processed;
  hooks.progress(tally.done, total);
  await hooks.retry(result.sessions);
}

/**
 * Restores every backed-up key of the current backup version into
 * {@link target}'s machine. Null when it failed (the backup is not enabled,
 * the server did not answer, the machine refused); otherwise what was imported.
 */
export async function restoreAll(
  target: BackupTarget,
  hooks: RestoreHooks,
): Promise<RestoreResult | null> {
  try {
    return await withBackupKey(target.machine, async (backup) => {
      const access = { session: target.session, version: backup.version };
      const source = await sourceOf(access, hooks.rooms);
      if (source === null) {
        return null;
      }
      const tally = { imported: 0, failed: 0, done: 0 };
      for (const roomId of source.rooms) {
        await importRoom({ target, backup, source, tally, hooks }, roomId);
      }
      return { imported: tally.imported, failed: tally.failed };
    });
  } catch {
    return null;
  }
}

/**
 * Fetches the one session {@link wanted} from the backup and imports it, then
 * has its events retried through {@link retry}. True when the machine took the
 * key; false when the backup has none, or anything failed.
 */
export async function restoreOne(
  target: BackupTarget,
  wanted: { readonly roomId: string; readonly sessionId: string },
  retry: RestoreHooks['retry'],
): Promise<boolean> {
  try {
    return await withBackupKey(target.machine, async (backup) => {
      const batch = await fetchScope(target.session, { version: backup.version, ...wanted });
      if (batch === null) {
        return false;
      }
      const result = await importSessions(
        { machine: target.machine, backup },
        batch,
        () => undefined,
      );
      await retry(result.sessions);
      return result.imported > 0;
    });
  } catch {
    return false;
  }
}
