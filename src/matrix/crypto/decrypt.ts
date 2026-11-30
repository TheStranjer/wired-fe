/**
 * Decrypting the `m.room.encrypted` events of room timelines (WFE-389,
 * decision 20): one event through the account's Olm machine
 * (`decryptRoomEvent`), and the reason in plain words when it cannot be read.
 * A decrypted event keeps its `event_id`, `sender`, `origin_server_ts` and
 * `unsigned` from the outer event and takes the clear `type` and `content`,
 * with the sender's `trust`. One that cannot be decrypted stays as it was,
 * marked with its `utd` reason. Encrypted state events and redacted events are
 * left alone (the spec has no encrypted state; a redaction took the content).
 * Nothing here throws.
 */
import { type CryptoModule, loadCrypto } from '../../crypto/load';
import type { OlmMachine } from '../../crypto/machine';
import { isRecord } from '../../lib/guards';
import type { EventTrust, TimelineEvent, UtdReason } from '../../state/matrixTimelineTypes';

/** The withheld codes (`m.room_key.withheld`) that mean the sender did not trust this device. */
const NOT_TRUSTED = new Set(['m.unverified', 'm.blacklisted']);

/** Whether {@link event} is an encrypted message that still has its content. */
export function isEncrypted(event: TimelineEvent): boolean {
  return (
    event.type === 'm.room.encrypted' &&
    event.state_key === undefined &&
    event.unsigned?.redacted_because === undefined
  );
}

/** The Megolm session id of an encrypted event, or null when its content has none. */
export function sessionIdOf(event: TimelineEvent): string | null {
  const id = event.content['session_id'];
  return typeof id === 'string' ? id : null;
}

/** The event as the library wants it: the JSON the homeserver sent, else rebuilt from its fields. */
function jsonOf(event: TimelineEvent): string {
  if (event.raw !== undefined) {
    return JSON.stringify(event.raw);
  }
  const { event_id, type, sender, origin_server_ts, content } = event;
  return JSON.stringify({ event_id, type, sender, origin_server_ts, content });
}

/** The reason {@link error} (what `decryptRoomEvent` rejected with) gives for an event staying encrypted. */
function reasonOf(crypto: CryptoModule, error: unknown): UtdReason {
  if (!isRecord(error)) {
    return 'other';
  }
  const withheld = error['withheldCode'];
  if (typeof withheld === 'string' && NOT_TRUSTED.has(withheld)) {
    return 'untrusted_device';
  }
  switch (error['code']) {
    case crypto.DecryptionErrorCode.MissingRoomKey:
      return 'waiting_key';
    case crypto.DecryptionErrorCode.UnknownMessageIndex:
      return 'before_join';
    default:
      return 'other';
  }
}

/** The shield colour of a decrypted event as {@link EventTrust}. */
function trustOf(
  crypto: CryptoModule,
  color: CryptoModule['ShieldState']['prototype']['color'],
): EventTrust {
  switch (color) {
    case crypto.ShieldColor.Red:
      return 'red';
    case crypto.ShieldColor.Grey:
      return 'grey';
    case crypto.ShieldColor.None:
      return 'none';
  }
}

/** What {@link event}'s clear form says, or null when it is not an event with a type and content. */
function clearParts(
  clear: unknown,
): { readonly type: string; readonly content: Readonly<Record<string, unknown>> } | null {
  if (!isRecord(clear)) {
    return null;
  }
  const { type, content } = clear;
  return typeof type === 'string' && isRecord(content) ? { type, content } : null;
}

/** {@link event} marked as unreadable for {@link utd}. */
function marked<E extends TimelineEvent>(event: E, utd: UtdReason): E {
  return { ...event, utd };
}

/** The machine and the library it was opened with. */
type Opened = { readonly machine: OlmMachine; readonly crypto: CryptoModule };

/** {@link event} with the clear form the machine returned; the event marked `other` when that form is malformed. */
async function opened<E extends TimelineEvent>(
  { machine, crypto }: Opened,
  roomId: string,
  event: E,
): Promise<E> {
  const decrypted = await machine.decryptRoomEvent(
    jsonOf(event),
    new crypto.RoomId(roomId),
    new crypto.DecryptionSettings(crypto.TrustRequirement.Untrusted),
  );
  const clear: unknown = JSON.parse(decrypted.event);
  const shield = decrypted.shieldState(false);
  const trust = trustOf(crypto, shield.color);
  shield.free();
  decrypted.free();
  const parts = clearParts(clear);
  return parts === null ? marked(event, 'other') : { ...event, ...parts, trust };
}

/**
 * Decrypts {@link event}, which must be {@link isEncrypted}, in room
 * {@link roomId}: the clear event, or the event itself marked with why it
 * could not be read.
 */
export async function decryptEvent<E extends TimelineEvent>(
  machine: OlmMachine,
  roomId: string,
  event: E,
): Promise<E> {
  const crypto = await loadCrypto();
  try {
    return await opened({ machine, crypto }, roomId, event);
  } catch (error: unknown) {
    return marked(event, reasonOf(crypto, error));
  }
}
