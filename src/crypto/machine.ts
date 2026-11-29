/**
 * The Olm machine of one Matrix account (WFE-364, decision 20): the three
 * calls of `@matrix-org/matrix-sdk-crypto-wasm` that open, close and delete the
 * machine and its IndexedDB store, and nothing else. Who may hold a store, and
 * when, is decided above this layer (src/matrix/crypto/machineOwner); this
 * module only does what it is told.
 */
import type {
  KeysBackupRequest,
  OlmMachine,
  RoomMessageRequest,
  Sas,
  ToDeviceRequest,
  VerificationRequest,
} from '@matrix-org/matrix-sdk-crypto-wasm';

import { loadCrypto } from './load';

export type {
  KeysBackupRequest,
  OlmMachine,
  RoomMessageRequest,
  Sas,
  ToDeviceRequest,
  VerificationRequest,
};

/** A request the machine wants sent: what {@link OlmMachine.outgoingRequests} hands out. */
export type OutgoingRequest = Awaited<ReturnType<OlmMachine['outgoingRequests']>>[number];

/** What opening a machine needs. */
export type MachineOptions = {
  /** The account's Matrix user id. */
  readonly userId: string;
  /** The device id of the account's sign-in. */
  readonly deviceId: string;
  /** The name of the IndexedDB store the machine keeps its keys in. */
  readonly storeName: string;
};

/** The two databases the library opens for a store, named after it. */
const STORE_SUFFIXES = ['::matrix-sdk-crypto', '::matrix-sdk-crypto-meta'] as const;

/** Loads the wasm if it is not yet loaded and opens the machine, creating the store on first use. */
export async function openMachine(options: MachineOptions): Promise<OlmMachine> {
  const { OlmMachine: Machine, UserId, DeviceId } = await loadCrypto();
  return await Machine.initialize(
    new UserId(options.userId),
    new DeviceId(options.deviceId),
    options.storeName,
  );
}

/** Closes {@link machine} and its IndexedDB connections; it cannot be used afterwards. */
export function closeMachine(machine: OlmMachine): void {
  machine.close();
}

/** Deletes one IndexedDB database; resolves when it is gone, rejects when the browser refuses. */
async function deleteDatabase(name: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => {
      resolve();
    };
    request.onerror = () => {
      reject(new Error(name, { cause: request.error }));
    };
  });
}

/**
 * Deletes every database of the store {@link storeName}. The machine that used
 * it must be closed first, or the browser holds the deletion back.
 */
export async function deleteStore(storeName: string): Promise<void> {
  await Promise.all(
    STORE_SUFFIXES.map(async (suffix) => {
      await deleteDatabase(`${storeName}${suffix}`);
    }),
  );
}
