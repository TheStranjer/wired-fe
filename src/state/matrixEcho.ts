/**
 * Local echo of a message the user sends into a Matrix room (WFE-371): the
 * action that adds the echo or marks it failed, and how it moves one room.
 * The timeline transitions themselves are in ./matrixTimelineEcho; the
 * server's copy replaces the echo when `/sync` delivers it
 * (./matrixTimeline).
 */
import type { MatrixRoom } from './matrixSyncRoom';
import { type LocalEvent, addLocalEcho, failLocalEcho } from './matrixTimelineEcho';

/** What happens to the echo of transaction {@link txnId}: it is shown pending, or sending it failed. */
type EchoChange =
  | { readonly kind: 'add'; readonly txnId: string; readonly event: LocalEvent }
  | { readonly kind: 'fail'; readonly txnId: string; readonly reason: string };

/** An echo in one room of one account is added, or fails. */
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
    case 'fail':
      return { ...room, timeline: failLocalEcho(room.timeline, change.txnId, change.reason) };
  }
}
