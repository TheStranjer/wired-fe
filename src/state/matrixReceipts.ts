/**
 * What a room's read state is (WFE-377, client-server API "Receipts" and
 * "Read markers"), pure: the `m.fully_read` marker of the user's own
 * account data in the room, where the user left off, and the `m.read` receipts
 * of the other users, each pointing at the newest event that user has read.
 * `/sync` sends a receipt event only for what changed, so a newer receipt
 * replaces a user's older one and the rest stay.
 */
import type { SyncEvent } from '../api/schemas/matrix/syncEvents';

/** The event each user has read up to, by Matrix user id. */
export type MatrixReceipts = ReadonlyMap<string, string>;

/** Nobody has read anything. */
export const NO_RECEIPTS: MatrixReceipts = new Map<string, string>();

/** Whether {@link value} is a plain object. */
function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whether a receipt body belongs to the main timeline: no thread, or `main`. Thread receipts say nothing of it. */
function isMainReceipt(body: unknown): boolean {
  const thread = isRecord(body) ? body['thread_id'] : undefined;
  return thread === undefined || thread === 'main';
}

/** The `[userId, eventId]` pairs of one `m.receipt` content: only public, main-timeline receipts. */
function pairsOf(
  content: Readonly<Record<string, unknown>>,
): readonly (readonly [string, string])[] {
  return Object.entries(content).flatMap(([eventId, types]) => {
    const readers = isRecord(types) ? types['m.read'] : undefined;
    return Object.entries(isRecord(readers) ? readers : {})
      .filter(([, body]) => isMainReceipt(body))
      .map(([userId]): readonly [string, string] => [userId, eventId]);
  });
}

/** {@link receipts} with every `m.receipt` event of {@link events} applied; the same map when none of them says anything. */
export function applyReceiptEvents(
  receipts: MatrixReceipts,
  events: readonly SyncEvent[],
): MatrixReceipts {
  const pairs = events
    .filter((event) => event.type === 'm.receipt')
    .flatMap((e) => pairsOf(e.content));
  return pairs.length === 0 ? receipts : new Map([...receipts, ...pairs]);
}

/** The event id of an `m.fully_read` content, or null when it names none. */
function fullyReadOf(content: Readonly<Record<string, unknown>>): string | null {
  const id = content['event_id'];
  return typeof id === 'string' ? id : null;
}

/** The fully-read marker after {@link events} (a room's account data): the last `m.fully_read` wins, and {@link before} stays when there is none. */
export function fullyReadAfter(before: string | null, events: readonly SyncEvent[]): string | null {
  const latest = events.findLast((event) => event.type === 'm.fully_read');
  return latest === undefined ? before : fullyReadOf(latest.content);
}
