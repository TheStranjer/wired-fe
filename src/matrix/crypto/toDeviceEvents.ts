/**
 * The subscriber API for the to-device events the Olm machine hands back after
 * `receiveSyncChanges` (WFE-383): the decrypted (or plain, or undecryptable)
 * events of one `/sync` response. Verification listens here. A listener that
 * throws is skipped, so one broken subscriber never stops sync or the others.
 */
import type { OlmMachine } from '../../crypto/machine';

/** What `receiveSyncChanges` returns: the processed to-device events of one response. */
export type ToDeviceEvents = Awaited<ReturnType<OlmMachine['receiveSyncChanges']>>;

/** What a listener gets: the account the events arrived for, and the events. */
type ToDeviceBatch = {
  readonly accountKey: string;
  readonly events: ToDeviceEvents;
};

/** A function that wants every {@link ToDeviceBatch}. */
export type ToDeviceListener = (batch: ToDeviceBatch) => void;

/** The listeners, in the order they subscribed. */
const LISTENERS = new Set<ToDeviceListener>();

/** Calls {@link listener} with every non-empty batch from now on; the returned function unsubscribes. */
export function onToDeviceEvents(listener: ToDeviceListener): () => void {
  const own: ToDeviceListener = (batch) => {
    listener(batch);
  };
  LISTENERS.add(own);
  return () => {
    LISTENERS.delete(own);
  };
}

/** Hands {@link events} of {@link accountKey} to every listener; nothing happens for an empty batch. */
export function publishToDeviceEvents(accountKey: string, events: ToDeviceEvents): void {
  if (events.length === 0) {
    return;
  }
  for (const listener of LISTENERS) {
    try {
      listener({ accountKey, events });
    } catch {
      // A broken subscriber must not take the sync loop or the other subscribers down.
    }
  }
}
