/**
 * One `/sync` response's encryption sections, handed to an account's Olm
 * machine (WFE-383, decision 20): `to_device.events` (as the raw JSON the
 * library wants), `device_lists`, `device_one_time_keys_count` and
 * `device_unused_fallback_key_types`. The decrypted to-device events that come
 * back go to the subscribers of ./toDeviceEvents, and the machine's queued
 * requests are sent. Nothing here throws: a section the library cannot take is
 * reported once per kind for as long as the machine lives and left out, and
 * sync goes on.
 */
import { publishToDeviceEvents } from './toDeviceEvents';
import type { SyncResponse } from '../../api/schemas/matrix/sync';
import { type CryptoModule, loadCrypto } from '../../crypto/load';
import type { OlmMachine } from '../../crypto/machine';

/** Which part of the step failed: the device list section, or the machine itself. */
type ChangesFailure = {
  readonly kind: 'device_lists' | 'machine';
  readonly message: string;
};

/** What a step tells and asks of its surroundings. */
export type ChangesHooks = {
  /** Hears the first failure of each kind. */
  readonly report: (failure: ChangesFailure) => void;
  /** Sends what the machine queued (`processOutgoing`). */
  readonly trigger: () => Promise<void>;
};

/** The failure kinds already reported, per machine. */
const REPORTED = new WeakMap<OlmMachine, Set<ChangesFailure['kind']>>();

/** Reports {@link failure} unless this kind was reported for {@link machine} before. */
function reportOnce(machine: OlmMachine, hooks: ChangesHooks, failure: ChangesFailure): void {
  const known = REPORTED.get(machine) ?? new Set<ChangesFailure['kind']>();
  REPORTED.set(machine, known);
  if (!known.has(failure.kind)) {
    known.add(failure.kind);
    hooks.report(failure);
  }
}

/** The `device_lists` section as the library's type; an empty one, reported, when a user id is malformed. */
function deviceListsOf(
  crypto: CryptoModule,
  lists: SyncResponse['device_lists'],
  fail: (failure: ChangesFailure) => void,
): InstanceType<CryptoModule['DeviceLists']> {
  try {
    return new crypto.DeviceLists(
      lists.changed.map((id) => new crypto.UserId(id)),
      lists.left.map((id) => new crypto.UserId(id)),
    );
  } catch (error: unknown) {
    fail({ kind: 'device_lists', message: String(error) });
    return new crypto.DeviceLists();
  }
}

/** One response of one account. */
export type ChangesSource = {
  readonly accountKey: string;
  readonly response: SyncResponse;
};

/**
 * Gives {@link machine} the encryption sections of {@link source}'s response and
 * waits for it, so the room events that follow see the new room keys; then
 * publishes the decrypted to-device events of its account and triggers the sending.
 */
export async function receiveChanges(
  machine: OlmMachine,
  source: ChangesSource,
  hooks: ChangesHooks,
): Promise<void> {
  const { accountKey, response } = source;
  const fail = (failure: ChangesFailure): void => {
    reportOnce(machine, hooks, failure);
  };
  try {
    const crypto = await loadCrypto();
    const events = await machine.receiveSyncChanges(
      JSON.stringify(response.to_device.events.map((event) => event.raw)),
      deviceListsOf(crypto, response.device_lists, fail),
      new Map(Object.entries(response.device_one_time_keys_count)),
      new Set(response.device_unused_fallback_key_types),
    );
    publishToDeviceEvents(accountKey, events);
    await hooks.trigger();
  } catch (error: unknown) {
    fail({ kind: 'machine', message: String(error) });
  }
}
