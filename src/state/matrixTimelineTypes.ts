/**
 * The shape of one Matrix room's timeline (pure state, no I/O) and the few
 * helpers every transition shares: the empty timeline, the 1,000-event cap,
 * the id an unsent local echo goes by and where a synced event goes among the
 * echoes. The transitions live in
 * `matrixTimeline.ts`, `matrixTimelineEcho.ts` and `matrixTimelineEdit.ts`.
 */
import type { ClientEvent } from '../api/matrix/event';
import type { RawEvent } from '../api/schemas/matrix/syncEvents';

/** The most events one room's timeline keeps; the oldest go first. */
export const MAX_TIMELINE_EVENTS = 1000;

/**
 * Why an encrypted event has no clear form: `waiting_key` (the sender's device
 * has not shared the room key yet), `later_key` (the key this device holds only
 * opens later messages), `untrusted_device` (the sender withheld the key from
 * this device) or `other` (anything else, or decryption was not tried).
 */
export type UtdReason = 'waiting_key' | 'later_key' | 'untrusted_device' | 'other';

/** The colour of a decrypted event's shield: `none` is clear, `grey` a low warning, `red` an important one. */
type Shield = 'none' | 'grey' | 'red';

/**
 * Why a decrypted event's shield is not clear (the library's shield state
 * code): `authenticity_not_guaranteed` (a key from backup, say),
 * `unknown_device`, `unsigned_device` (the sender's device is not signed by
 * its owner), `unverified_identity` (the sender is not verified),
 * `verification_violation` (a verified sender changed identity),
 * `mismatched_sender` (the key's device belongs to someone else) or `other`.
 */
export type ShieldReason =
  | 'authenticity_not_guaranteed'
  | 'unknown_device'
  | 'unsigned_device'
  | 'unverified_identity'
  | 'verification_violation'
  | 'mismatched_sender'
  | 'other';

/** How far the sender's device of a decrypted event can be trusted (WFE-401); a shield that is not clear has its reason. */
export type EventTrust =
  | { readonly shield: Extract<Shield, 'none'>; readonly reason: null }
  | { readonly shield: Exclude<Shield, 'none'>; readonly reason: ShieldReason };

/**
 * An event of a room, as `/sync` and `/messages` list it; `raw` is there when
 * it came from `/sync`. The decryptor (WFE-389) adds `trust` to an event it
 * opened, and `utd` to an encrypted one it could not.
 */
export type TimelineEvent = Omit<ClientEvent, 'room_id'> & {
  readonly raw?: RawEvent;
  readonly utd?: UtdReason;
  readonly trust?: EventTrust;
};

/** Where an entry stands: the server has it, it is on its way, or sending it failed. */
type EntryState = 'sent' | 'pending' | 'failed';

/** One event of the timeline with what the client knows about it. */
export type TimelineEntry = {
  /** The key in `byId`: the event's `event_id`, or {@link localEchoId} for an echo. */
  readonly id: string;
  readonly event: TimelineEvent;
  readonly state: EntryState;
  /** The transaction id of an echo, until the server's copy replaces it; null otherwise. */
  readonly txnId: string | null;
  /** Why sending failed; null unless `state` is `failed`. */
  readonly failure: string | null;
  /** The event was redacted: its content is gone. */
  readonly redacted: boolean;
};

/** One room's timeline. */
export type MatrixTimeline = {
  /** Entry ids, oldest first; new synced events go before the echoes. */
  readonly events: readonly string[];
  readonly byId: ReadonlyMap<string, TimelineEntry>;
  /** Transaction id to the id of the echo that has not been confirmed. */
  readonly pendingByTxn: ReadonlyMap<string, string>;
  /**
   * The event id the homeserver gave a sent echo to its transaction id, until
   * the server's copy confirms the echo: a copy without `transaction_id` still does.
   */
  readonly sentEvents: ReadonlyMap<string, string>;
  /** Events were skipped before the newest run: the token to page the gap with, or null. */
  readonly gapBefore: string | null;
  /**
   * The id of the first event after the gap, where the events that fill it go: the first of the limited batch,
   * held before it or not. Null with no gap or no event after it; the fill then follows the last synced event.
   */
  readonly gapAnchor: string | null;
  /** The token to page back before the oldest event with, or null when there is nothing older. */
  readonly backToken: string | null;
};

/** A timeline with no events. */
export const EMPTY_TIMELINE: MatrixTimeline = {
  events: [],
  byId: new Map(),
  pendingByTxn: new Map(),
  sentEvents: new Map(),
  gapBefore: null,
  gapAnchor: null,
  backToken: null,
};

/** The id an echo goes by in `byId` until the server's event id is known. */
export function localEchoId(txnId: string): string {
  return `local:${txnId}`;
}

/** An entry for an event the server has; one it already redacted (`unsigned.redacted_because`) is redacted. */
export function sentEntry(event: TimelineEvent): TimelineEntry {
  const redacted = event.unsigned?.redacted_because !== undefined;
  return { id: event.event_id, event, state: 'sent', txnId: null, failure: null, redacted };
}

/** `timeline` with `entry` swapped in under its id. */
export function withEntry(timeline: MatrixTimeline, entry: TimelineEntry): MatrixTimeline {
  return { ...timeline, byId: new Map(timeline.byId).set(entry.id, entry) };
}

/**
 * Where the synced events of `events` end: the index of the first echo (an
 * entry that is not `sent`), or the length when there is none.
 */
export function syncedEnd(events: readonly string[], byId: MatrixTimeline['byId']): number {
  const echo = events.findIndex((id) => byId.get(id)?.state !== 'sent');
  return echo < 0 ? events.length : echo;
}

/**
 * `events` with the synced event `id` before the first echo, or at the end when
 * there is none: what the server has not ordered yet stays below what it has.
 */
export function insertSynced(
  events: readonly string[],
  byId: MatrixTimeline['byId'],
  id: string,
): readonly string[] {
  const at = syncedEnd(events, byId);
  return [...events.slice(0, at), id, ...events.slice(at)];
}

/**
 * `timeline` cut to {@link MAX_TIMELINE_EVENTS}: the oldest synced entries go
 * (never an echo, pending or failed), and `token` (when there is one) becomes
 * the `backToken` that pages them back. Every echo stays, so `pendingByTxn`
 * and `sentEvents` stay as they are.
 */
export function capTimeline(timeline: MatrixTimeline, token: string | null): MatrixTimeline {
  const extra = timeline.events.length - MAX_TIMELINE_EVENTS;
  if (extra <= 0) {
    return timeline;
  }
  const sent = timeline.events.filter((id) => timeline.byId.get(id)?.state === 'sent');
  const dropped = new Set(sent.slice(0, extra));
  const byId = new Map(timeline.byId);
  for (const id of dropped) {
    byId.delete(id);
  }
  return {
    ...timeline,
    events: timeline.events.filter((id) => !dropped.has(id)),
    byId,
    backToken: token ?? timeline.backToken,
  };
}
