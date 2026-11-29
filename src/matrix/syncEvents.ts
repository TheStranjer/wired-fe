/**
 * The subscriber API for the parts of a `/sync` response that stay out of app
 * state (WFE-362): to-device events, device list changes, one-time key counts
 * and account data. The sync engine calls {@link publishSync} with every
 * response before it dispatches the response to the reducer, so a listener
 * (`src/crypto` glue, the `m.direct` reader) sees a room key before the message
 * that needs it is applied. A listener that throws is skipped, so one broken
 * subscriber never stops the loop or the ones after it.
 */
import type { SyncResponse } from '../api/schemas/matrix/sync';
import type { SyncEvent } from '../api/schemas/matrix/syncEvents';

/** What a listener gets for one response of one account. */
type SyncSections = {
  /** The key of the account the response belongs to. */
  readonly accountKey: string;
  /** The response's `next_batch`. */
  readonly nextBatch: string;
  /** `to_device.events`: messages sent to this device. */
  readonly toDevice: readonly SyncEvent[];
  /** `device_lists`: whose devices changed, and who no room shares with the user any more. */
  readonly deviceLists: SyncResponse['device_lists'];
  /** `device_one_time_keys_count`: how many one-time keys of each algorithm the server holds. */
  readonly oneTimeKeysCount: SyncResponse['device_one_time_keys_count'];
  /** `device_unused_fallback_key_types`: the algorithms whose fallback key is unused. */
  readonly unusedFallbackKeyTypes: readonly string[];
  /** The global `account_data.events`. */
  readonly accountData: readonly SyncEvent[];
};

/** A function that wants every {@link SyncSections}. */
export type SyncListener = (sections: SyncSections) => void;

/** The listeners, in the order they subscribed. */
const LISTENERS = new Set<SyncListener>();

/** Calls {@link listener} with the sections of every response from now on; the returned function unsubscribes. */
export function onSync(listener: SyncListener): () => void {
  const own: SyncListener = (sections) => {
    listener(sections);
  };
  LISTENERS.add(own);
  return () => {
    LISTENERS.delete(own);
  };
}

/** The listener-facing sections of {@link response}. */
function sectionsOf(accountKey: string, response: SyncResponse): SyncSections {
  return {
    accountKey,
    nextBatch: response.next_batch,
    toDevice: response.to_device.events,
    deviceLists: response.device_lists,
    oneTimeKeysCount: response.device_one_time_keys_count,
    unusedFallbackKeyTypes: response.device_unused_fallback_key_types,
    accountData: response.account_data.events,
  };
}

/** Hands the sections of {@link response} to every listener; a listener that throws is skipped. */
export function publishSync(accountKey: string, response: SyncResponse): void {
  const sections = sectionsOf(accountKey, response);
  for (const listener of LISTENERS) {
    try {
      listener(sections);
    } catch {
      // A broken subscriber must not take the sync loop or the other subscribers down.
    }
  }
}
