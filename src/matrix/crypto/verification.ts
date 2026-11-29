/**
 * Interactive device verification by emoji (SAS) as a pure state API (WFE-393,
 * decision 20): no UI, only {@link VerificationSession}s and the calls that move
 * them. The Olm machine runs the protocol. A request arrives as a to-device
 * event (heard from ./toDeviceEvents) or as a room event (fed from the sync
 * step, ./verificationRoom); {@link requestOwnDevice} and {@link requestUser}
 * start one. After every action and every event the session is read from the
 * machine again, listeners hear what changed, and the requests the machine
 * handed back or queued are sent through the {@link VerificationHost} given to
 * {@link startVerification}. A session ends by itself after the spec's timeouts
 * (./verificationTimers).
 */
import { type ToDeviceEvents, onToDeviceEvents } from './toDeviceEvents';
import { headerOf } from './verificationEvents';
import { machineOf, syncUser } from './verificationFlow';
import { type VerificationHost, clearEntries, setHost } from './verificationStore';

export { accept, cancel, confirmMatch, reportMismatch, startEmoji } from './verificationActions';
export { requestOwnDevice, requestUser } from './verificationRequests';
export type { VerificationSession } from './verificationSession';
export { onIncoming, onSessionChange, sessionOf } from './verificationStore';
export type { VerificationHost } from './verificationStore';

/** The senders of the verification events among {@link events}. */
function verificationSenders(events: ToDeviceEvents): readonly string[] {
  const senders = events.flatMap((event) => {
    const header = 'rawEvent' in event ? headerOf(event.rawEvent) : null;
    return header?.type.startsWith('m.key.verification.') === true ? [header.sender] : [];
  });
  return [...new Set(senders)];
}

/** Reads what the to-device {@link events} of {@link accountKey} changed. Never rejects. */
async function receiveToDevice(accountKey: string, events: ToDeviceEvents): Promise<void> {
  const senders = verificationSenders(events);
  try {
    const machine = senders.length === 0 ? null : await machineOf(accountKey);
    if (machine !== null) {
      await Promise.all(
        senders.map(async (sender) => {
          await syncUser(accountKey, machine, sender);
        }),
      );
    }
  } catch {
    // A verification that cannot be read must not stop the events after it.
  }
}

/**
 * Starts the module: listens for verification events of to-device messages and
 * sends through {@link host}. The returned function stops it and forgets every
 * session.
 */
export function startVerification(host: VerificationHost): () => void {
  setHost(host);
  const stop = onToDeviceEvents(({ accountKey, events }) => {
    void receiveToDevice(accountKey, events);
  });
  return () => {
    stop();
    setHost(null);
    clearEntries();
  };
}
