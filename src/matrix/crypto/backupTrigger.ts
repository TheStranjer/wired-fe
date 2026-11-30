/**
 * The app's side of the key backup (WFE-397): while an account's backup is
 * `enabled` its room keys are uploaded after every sync that brought room keys
 * and every {@link INTERVAL_MS}. {@link startBackup} listens for the status
 * changes and the to-device events; {@link triggerBackup} has the machine
 * encrypt what is not backed up and sends it with the rest of its queue.
 * {@link resumeAccountBackup} picks up a backup a reloaded machine remembers.
 * A status that needs the reader (`missingKey`, `error`) is said once in the
 * status window.
 */
import { backupStatus, onBackupChange, queueBackup, resumeBackup } from './backup';
import { backupLine } from './backupLine';
import { type BackupStatus, setBackupStatus } from './backupStore';
import { machineFor, machineStateFor } from './machineOwner';
import { triggerOutgoing } from './outgoingTrigger';
import { type ToDeviceEvents, onToDeviceEvents } from './toDeviceEvents';
import { headerOf } from './verificationEvents';
import type { OlmMachine } from '../../crypto/machine';
import { type RefreshDeps, accountOf, printStatus } from '../../state/refreshSession';

/** How often the room keys are uploaded whatever the syncs brought: ten minutes. */
export const INTERVAL_MS = 10 * 60 * 1000;

/** The to-device events that carry room keys. */
const ROOM_KEY_TYPES = new Set(['m.room_key', 'm.forwarded_room_key']);

/** The running timer of each account. */
const TIMERS = new Map<string, ReturnType<typeof setInterval>>();

/** The account's machine when it is open; null otherwise. */
async function openMachine(accountKey: string): Promise<OlmMachine | null> {
  const opened = machineStateFor(accountKey) === 'open' ? machineFor(accountKey) : null;
  return (await opened?.catch(() => null)) ?? null;
}

/** Whether {@link events} include room keys. */
function hasRoomKeys(events: ToDeviceEvents): boolean {
  return events.some((event) => {
    const header = 'rawEvent' in event ? headerOf(event.rawEvent) : null;
    return header !== null && ROOM_KEY_TYPES.has(header.type);
  });
}

/**
 * Uploads the room keys of {@link accountKey} that are not backed up yet. Does
 * nothing unless its backup is enabled; a backup whose machine is gone is off.
 */
export async function triggerBackup(deps: RefreshDeps, accountKey: string): Promise<void> {
  if (backupStatus(accountKey) !== 'enabled') {
    return;
  }
  const machine = await openMachine(accountKey);
  if (machine === null) {
    setBackupStatus(accountKey, 'off');
  } else if (await queueBackup(machine)) {
    await triggerOutgoing(deps, accountKey);
  }
}

/** Looks at the stored backup state of {@link accountKey}'s machine, once per machine. */
export async function resumeAccountBackup(accountKey: string): Promise<void> {
  const machine = await openMachine(accountKey);
  if (machine !== null) {
    await resumeBackup(accountKey, machine);
  }
}

/** Starts the periodic upload of {@link accountKey}, if it has none. */
function startTimer(deps: RefreshDeps, accountKey: string): void {
  if (!TIMERS.has(accountKey)) {
    const timer = setInterval(() => {
      void triggerBackup(deps, accountKey);
    }, INTERVAL_MS);
    TIMERS.set(accountKey, timer);
  }
}

/** Stops the periodic upload of {@link accountKey}. */
function stopTimer(accountKey: string): void {
  clearInterval(TIMERS.get(accountKey));
  TIMERS.delete(accountKey);
}

/** Reacts to {@link accountKey}'s backup reaching {@link status}: timer, first upload, and a line. */
function follow(deps: RefreshDeps, accountKey: string, status: BackupStatus): void {
  if (status === 'enabled') {
    startTimer(deps, accountKey);
    void triggerBackup(deps, accountKey);
  } else {
    stopTimer(accountKey);
  }
  const line = backupLine(status, accountOf(deps, accountKey)?.handle ?? accountKey);
  if (line !== null) {
    printStatus(deps, line.level, line.text);
  }
}

/**
 * Starts the uploads of the accounts of {@link deps}; the returned function
 * stops them and every timer.
 */
export function startBackup(deps: RefreshDeps): () => void {
  const stopStatus = onBackupChange((accountKey, status) => {
    follow(deps, accountKey, status);
  });
  const stopEvents = onToDeviceEvents(({ accountKey, events }) => {
    if (hasRoomKeys(events)) {
      void triggerBackup(deps, accountKey);
    }
  });
  return () => {
    stopStatus();
    stopEvents();
    for (const key of [...TIMERS.keys()]) {
      stopTimer(key);
    }
  };
}
