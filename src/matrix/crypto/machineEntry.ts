/**
 * One hold on the Olm machine of a Matrix account (WFE-364): the Web Lock
 * `wired-crypto-<account key>`, taken with `ifAvailable` so a tab never waits
 * for another, and the machine opened and closed inside it. The lock is
 * released when the hold is released or when opening fails; the owner
 * (./machineOwner) keeps one hold per account.
 */
import { type OlmMachine, closeMachine, openMachine } from '../../crypto/machine';
import { hashString } from '../../lib/hashString';

/** What the machine of an account is doing. */
export type MachineState = 'opening' | SettledState;

/** The states a hold ends in: what a listener is told. */
export type SettledState = 'open' | 'lockedElsewhere' | 'failed';

/** Who an account is on its homeserver: all a machine is opened from. */
export type MachineIdentity = {
  readonly accountKey: string;
  readonly userId: string;
  readonly deviceId: string;
};

/** The hold of one account's machine. */
export type Entry = {
  /** Where the hold is; changed by the hold itself. */
  state: MachineState;
  /** True once {@link release} was called; nothing is opened or announced after that. */
  stopped: boolean;
  /** Settles with the machine once open; rejects when it never opens. */
  readonly machine: Promise<OlmMachine>;
  /** Ends the hold: the machine is closed and the lock released. */
  readonly release: () => void;
  /** Settles once the lock callback is over and the lock is free. */
  finished: Promise<void>;
};

/** The name of the Web Lock that guards the store of {@link accountKey}. */
export function lockName(accountKey: string): string {
  return `wired-crypto-${accountKey}`;
}

/** The name of the IndexedDB store of {@link accountKey}'s machine. */
export function storeNameFor(accountKey: string): string {
  return `wired-crypto-${hashString(accountKey)}`;
}

/** What a hold runs on: its entry, the way out of the machine promise, and the listener. */
type Hold = {
  readonly identity: MachineIdentity;
  readonly entry: Entry;
  readonly opened: (machine: OlmMachine) => void;
  readonly refused: (reason: unknown) => void;
  readonly released: Promise<void>;
  readonly notify: (state: SettledState) => void;
};

/** Moves the entry to {@link state} and tells the listener, unless the hold was stopped. */
function settle(hold: Hold, state: SettledState): void {
  const { entry } = hold;
  entry.state = state;
  if (!entry.stopped) {
    hold.notify(state);
  }
}

/** The machine of the hold, or null when the hold was stopped or the machine would not open. */
async function openHeld(hold: Hold): Promise<OlmMachine | null> {
  const { identity } = hold;
  if (hold.entry.stopped) {
    hold.refused(new Error(lockName(identity.accountKey)));
    return null;
  }
  try {
    return await openMachine({
      userId: identity.userId,
      deviceId: identity.deviceId,
      storeName: storeNameFor(identity.accountKey),
    });
  } catch (error: unknown) {
    hold.refused(error);
    settle(hold, 'failed');
    return null;
  }
}

/** The lock callback: nothing opens without the lock, and the lock lasts as long as the machine does. */
async function onLock(hold: Hold, lock: Lock | null): Promise<void> {
  if (lock === null) {
    hold.refused(new Error(lockName(hold.identity.accountKey)));
    settle(hold, 'lockedElsewhere');
    return;
  }
  const machine = await openHeld(hold);
  if (machine !== null) {
    hold.opened(machine);
    settle(hold, 'open');
    await hold.released;
    closeMachine(machine);
  }
}

/**
 * Starts a hold on {@link identity}'s machine: once {@link after} (the end of
 * an earlier hold of the same account) is over, asks for the lock without
 * waiting and opens the machine when it is granted. {@link notify} hears each
 * state the hold reaches after `opening`.
 */
export function beginHold(
  identity: MachineIdentity,
  notify: (state: SettledState) => void,
  after: Promise<void>,
): Entry {
  const released = Promise.withResolvers<undefined>();
  const machine = Promise.withResolvers<OlmMachine>();
  // A caller that never asks for the machine must not raise an unhandled rejection.
  machine.promise.catch(() => undefined);
  const entry: Entry = {
    state: 'opening',
    stopped: false,
    machine: machine.promise,
    release: () => {
      released.resolve(undefined);
    },
    finished: Promise.resolve(),
  };
  const hold: Hold = {
    identity,
    entry,
    opened: machine.resolve,
    refused: machine.reject,
    released: released.promise,
    notify,
  };
  const request = async (): Promise<void> => {
    await navigator.locks.request(
      lockName(identity.accountKey),
      { ifAvailable: true },
      async (lock) => {
        await onLock(hold, lock);
      },
    );
  };
  entry.finished = after.then(request);
  return entry;
}
