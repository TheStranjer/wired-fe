/**
 * Local echo of a message the user sends into a Matrix room (WFE-371): the
 * action that adds the echo, records the event id the homeserver gave it, or
 * marks it failed, and how it moves one room. The timeline transitions
 * themselves are in ./matrixTimelineEcho; the server's copy replaces the echo
 * when `/sync` or `/messages` delivers it (./matrixTimeline).
 */
import type { MatrixRoom } from './matrixSyncRoom';
import { type LocalEvent, addLocalEcho, failLocalEcho, markEchoSent } from './matrixTimelineEcho';

/**
 * What happens to the echo of transaction {@link txnId}: it is shown pending,
 * the homeserver took it as {@link eventId}, or sending it failed.
 */
type EchoChange =
  | { readonly kind: 'add'; readonly txnId: string; readonly event: LocalEvent }
  | { readonly kind: 'sent'; readonly txnId: string; readonly eventId: string }
  | { readonly kind: 'fail'; readonly txnId: string; readonly reason: string };

/** An echo in one room of one account is added, sent, or fails. */
export type MatrixEchoAction = {
  readonly type: 'matrixEcho';
  readonly accountKey: string;
  readonly roomId: string;
  readonly change: EchoChange;
};

/** {@link room} with {@link change} applied to its timeline. */
export function withEchoChange(room: MatrixRoom, change: EchoChange): MatrixRoom {
  switch (change.kind) {
    case 'add':
      return { ...room, timeline: addLocalEcho(room.timeline, change.txnId, change.event) };
    case 'sent':
      return { ...room, timeline: markEchoSent(room.timeline, change.txnId, change.eventId) };
    case 'fail':
      return { ...room, timeline: failLocalEcho(room.timeline, change.txnId, change.reason) };
  }
}
