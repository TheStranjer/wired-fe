/**
 * The app's side of the key backup restore (WFE-398): when an account's backup
 * becomes enabled right after its recovery was unlocked (a new device) and on
 * `/restorekeys`, {@link restoreNow} downloads and imports every backed-up room
 * key and says so in the status window (progress every {@link PROGRESS_STEP}
 * keys, then the count). When an event cannot be read for want of its session
 * and the backup is enabled, that one session is fetched, once per session per
 * load. After any import the events waiting for the imported sessions are
 * decrypted again. A failure is one line and never reaches the sync loop.
 */
import { backupStatus, onBackupChange } from './backup';
import type { BackupTarget } from './backupKeys';
import { retrySession } from './decryptRetry';
import { machineFor, machineStateFor } from './machineOwner';
import { onMissingSession } from './missingSession';
import { takeUnlocked } from './recoveryUnlocked';
import { type RestoreHooks, restoreAll, restoreOne } from './restore';
import { type RestoreNote, restoreLine } from './restoreLine';
import { heldRooms } from './undecryptable';
import { t } from '../../i18n/translate';
import { type RefreshDeps, accountOf, printStatus } from '../../state/refreshSession';
import { matrixSessionFor } from '../session';

/** Progress is shown each time this many more keys are done. */
const PROGRESS_STEP = 100;

/** The accounts a restore is running for. */
const RUNNING = new Set<string>();

/** The sessions already asked for on demand: account, room and session id. */
const TRIED = new Set<string>();

/** The account's machine, user and session for a restore; null when it has no open machine or no Matrix session. */
async function targetOf(deps: RefreshDeps, accountKey: string): Promise<BackupTarget | null> {
  const opened = machineStateFor(accountKey) === 'open' ? machineFor(accountKey) : null;
  const machine = (await opened?.catch(() => null)) ?? null;
  const matrix = matrixSessionFor(deps, accountKey);
  const account = accountOf(deps, accountKey);
  if (machine === null || matrix === null || account === null) {
    return null;
  }
  const session = { baseUrl: matrix.baseUrl, token: account.token };
  return { accountKey, userId: matrix.userId, machine, session };
}

/** The rooms of {@link accountKey} in the order to restore them: those with undecryptable events, then the rest. */
function roomsOf(deps: RefreshDeps, accountKey: string): readonly string[] {
  const joined = deps.getState().matrix.get(accountKey)?.rooms.keys() ?? [];
  return [...new Set([...heldRooms(accountKey), ...joined])];
}

/** Says {@link note} for the account {@link handle} in the status window. */
function say(deps: RefreshDeps, handle: string, note: RestoreNote): void {
  const line = restoreLine(note, handle);
  printStatus(deps, line.level, line.text);
}

/** The retry of the events waiting for imported sessions. */
function retrier(deps: RefreshDeps, target: BackupTarget): RestoreHooks['retry'] {
  return async (sessions) => {
    const refs = [...sessions].flatMap(([roomId, ids]) =>
      [...ids].map((sessionId) => ({ accountKey: target.accountKey, roomId, sessionId })),
    );
    for (const ref of refs) {
      await retrySession(target.machine, ref, deps.dispatch);
    }
  };
}

/** The progress hook of a restore: a line each {@link PROGRESS_STEP} keys. */
function progressOf(deps: RefreshDeps, handle: string): RestoreHooks['progress'] {
  let shown = 0;
  return (done, total) => {
    if (done - shown >= PROGRESS_STEP) {
      shown = done;
      say(deps, handle, { kind: 'progress', done, total });
    }
  };
}

/** Restores the keys of {@link accountKey}, called {@link handle}, which has no restore running; the refusal when it cannot start. */
async function start(
  deps: RefreshDeps,
  accountKey: string,
  handle: string,
): Promise<string | null> {
  const target = await targetOf(deps, accountKey);
  if (target === null) {
    return t('matrix.verify_unavailable');
  }
  const hooks = {
    rooms: roomsOf(deps, accountKey),
    progress: progressOf(deps, handle),
    retry: retrier(deps, target),
  };
  const result = await restoreAll(target, hooks);
  say(deps, handle, result === null ? { kind: 'failed' } : { kind: 'done', ...result });
  return null;
}

/**
 * Restores the room keys of {@link accountKey} from its key backup. Resolves to
 * why it could not start (the backup is off, a restore is already running, the
 * machine is not open), or null once it ran, whatever came of it. Never rejects.
 */
export async function restoreNow(deps: RefreshDeps, accountKey: string): Promise<string | null> {
  const handle = accountOf(deps, accountKey)?.handle ?? accountKey;
  if (RUNNING.has(accountKey)) {
    return t('matrix.restore_busy', { handle });
  }
  if (backupStatus(accountKey) !== 'enabled') {
    return t('matrix.restore_no_backup', { handle });
  }
  RUNNING.add(accountKey);
  try {
    return await start(deps, accountKey, handle);
  } catch {
    say(deps, handle, { kind: 'failed' });
    return null;
  } finally {
    RUNNING.delete(accountKey);
  }
}

/** Fetches the one session {@link sessionId} of {@link roomId} for {@link accountKey}, if that was not tried yet and the backup is on. */
async function restoreMissing(
  deps: RefreshDeps,
  room: { readonly accountKey: string; readonly roomId: string },
  sessionId: string,
): Promise<void> {
  const { accountKey, roomId } = room;
  const key = JSON.stringify([accountKey, roomId, sessionId]);
  if (RUNNING.has(accountKey) || TRIED.has(key) || backupStatus(accountKey) !== 'enabled') {
    return;
  }
  TRIED.add(key);
  try {
    const target = await targetOf(deps, accountKey);
    if (target !== null) {
      await restoreOne(target, { roomId, sessionId }, retrier(deps, target));
    }
  } catch {
    // A session that cannot be fetched stays unreadable; nothing else is told.
  }
}

/**
 * Starts the restores of the accounts of {@link deps}: after an unlock turns the
 * backup on, and for each session found missing. The returned function stops them.
 */
export function startRestore(deps: RefreshDeps): () => void {
  const stopStatus = onBackupChange((accountKey, status) => {
    if (status === 'enabled' && takeUnlocked(accountKey)) {
      void restoreNow(deps, accountKey);
    }
  });
  const stopMissing = onMissingSession((scope, sessionId) => {
    void restoreMissing(deps, scope, sessionId);
  });
  return () => {
    stopStatus();
    stopMissing();
  };
}
