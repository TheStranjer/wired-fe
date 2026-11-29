/**
 * Who holds the Olm machine of each Matrix account (WFE-364, decision 20,
 * docs/MATRIX.md 2.3). A machine keeps its keys in an IndexedDB store that may
 * belong to one tab at a time, so {@link startMachine} takes the Web Lock
 * `wired-crypto-<account key>` first (./machineEntry) and holds it for the
 * session. When another tab holds it nothing is opened and the account's state
 * is `lockedElsewhere`. {@link stopMachine} (sign-out) closes the machine and
 * releases the lock; deleting the store is the separate, explicit
 * {@link forgetCryptoStore}.
 */
import {
  type Entry,
  type MachineIdentity,
  type MachineState,
  type SettledState,
  beginHold,
  lockName,
  storeNameFor,
} from './machineEntry';
import { type OlmMachine, deleteStore } from '../../crypto/machine';

export type { MachineIdentity, MachineState };

/** The hold of every account that was started and not stopped. */
const ENTRIES = new Map<string, Entry>();

/**
 * The end of the last hold each account released. A machine started again
 * (React runs an effect twice in development) waits for it, or it would find
 * its own lock still taken and think another tab had it.
 */
const STOPPING = new Map<string, Promise<void>>();

/**
 * Starts the machine of {@link identity}'s account: takes the lock and opens
 * it. Calling it again while the machine is opening or open does nothing; once
 * the account is `lockedElsewhere` or `failed` it tries again. {@link notify}
 * hears each state the machine reaches after `opening`.
 */
export function startMachine(
  identity: MachineIdentity,
  notify: (state: SettledState) => void,
): void {
  const current = ENTRIES.get(identity.accountKey);
  if (current?.state === 'opening' || current?.state === 'open') {
    return;
  }
  const earlier = STOPPING.get(identity.accountKey) ?? Promise.resolve();
  ENTRIES.set(identity.accountKey, beginHold(identity, notify, earlier));
}

/** The keys of the accounts whose machine is started and not stopped. */
export function startedKeys(): readonly string[] {
  return [...ENTRIES.keys()];
}

/** What the account's machine is doing; null when it was never started or was stopped. */
export function machineStateFor(accountKey: string): MachineState | null {
  return ENTRIES.get(accountKey)?.state ?? null;
}

/**
 * The account's machine once it is open; null when it is not started, is
 * `lockedElsewhere` or `failed`. The promise rejects when an opening machine
 * ends up not opening, or is stopped before it did.
 */
export function machineFor(accountKey: string): Promise<OlmMachine> | null {
  const entry = ENTRIES.get(accountKey);
  return entry?.state === 'opening' || entry?.state === 'open' ? entry.machine : null;
}

/** Closes the account's machine and releases its lock; resolves once the lock is free. */
export async function stopMachine(accountKey: string): Promise<void> {
  const entry = ENTRIES.get(accountKey);
  if (entry === undefined) {
    return;
  }
  ENTRIES.delete(accountKey);
  entry.stopped = true;
  entry.release();
  STOPPING.set(accountKey, entry.finished);
  await entry.finished;
}

/**
 * Deletes the account's crypto store, after stopping its machine here. The
 * store is deleted only while this tab holds its lock; false means another tab
 * holds it and nothing was deleted.
 */
export async function forgetCryptoStore(accountKey: string): Promise<boolean> {
  await stopMachine(accountKey);
  return await navigator.locks.request(
    lockName(accountKey),
    { ifAvailable: true },
    async (lock) => {
      if (lock === null) {
        return false;
      }
      await deleteStore(storeNameFor(accountKey));
      return true;
    },
  );
}
