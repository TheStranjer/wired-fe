/**
 * One joined Matrix room in the app state (pure, no I/O): its state, timeline
 * and members models with the unread counts, and how one `/sync` `rooms.join`
 * entry moves them (WFE-362). Every part of a `/sync` room that the spec marks
 * "only when it changed" leaves the old value alone when it is absent.
 */
import { type MatrixMembers, applyMemberEvents, emptyMembers } from './matrixMembers';
import {
  type MatrixReceipts,
  NO_RECEIPTS,
  applyReceiptEvents,
  fullyReadAfter,
} from './matrixReceipts';
import {
  type MatrixRoomState,
  applyStateEvents,
  createMatrixRoom,
  withSummary,
} from './matrixRoom';
import { appendSync } from './matrixTimeline';
import { EMPTY_TIMELINE, type MatrixTimeline } from './matrixTimelineTypes';
import { applyTypingEvents } from './matrixTyping';
import type { JoinedRoom } from '../api/schemas/matrix/syncRoom';

/** A room the user is in. */
export type MatrixRoom = {
  readonly state: MatrixRoomState;
  readonly timeline: MatrixTimeline;
  readonly members: MatrixMembers;
  /** `unread_notifications.notification_count`: 0 until the server says. */
  readonly notificationCount: number;
  /** `unread_notifications.highlight_count`: 0 until the server says. */
  readonly highlightCount: number;
  /** The user ids typing now: the latest `m.typing` of `ephemeral.events` (WFE-376). */
  readonly typing: readonly string[];
  /** The event the user's `m.fully_read` marker is on; null until the server says (WFE-377). */
  readonly fullyRead: string | null;
  /** The event each other user has read up to (`m.receipt`, WFE-377). */
  readonly receipts: MatrixReceipts;
};

/** A room nothing is known of yet. */
export function emptyRoom(roomId: string): MatrixRoom {
  return {
    state: createMatrixRoom(roomId),
    timeline: EMPTY_TIMELINE,
    members: emptyMembers(),
    notificationCount: 0,
    highlightCount: 0,
    typing: [],
    fullyRead: null,
    receipts: NO_RECEIPTS,
  };
}

/**
 * The state events one response brings: `state_after` when the server uses it
 * (then the timeline no longer changes state), else `state` followed by the
 * timeline's own state events, in order.
 */
function stateEventsOf(joined: JoinedRoom): JoinedRoom['state']['events'] {
  return joined.state_after?.events ?? [...joined.state.events, ...joined.timeline.events];
}

/** The room state with the summary parts the response sent folded in. */
function withSummaryOf(state: MatrixRoomState, summary: JoinedRoom['summary']): MatrixRoomState {
  const heroes = summary['m.heroes'];
  const joinedCount = summary['m.joined_member_count'];
  const invitedCount = summary['m.invited_member_count'];
  return withSummary(state, {
    ...(heroes.length > 0 ? { heroes } : {}),
    ...(joinedCount === undefined ? {} : { joinedMemberCount: joinedCount }),
    ...(invitedCount === undefined ? {} : { invitedMemberCount: invitedCount }),
  });
}

/** The room's unread counts, each one replaced only when the response sent it. */
function withCounts(room: MatrixRoom, counts: JoinedRoom['unread_notifications']): MatrixRoom {
  return {
    ...room,
    notificationCount: counts?.notification_count ?? room.notificationCount,
    highlightCount: counts?.highlight_count ?? room.highlightCount,
  };
}

/** {@link room} with one `rooms.join` entry applied: state, members, timeline, summary, unread counts, read state. */
export function applyJoinedRoom(room: MatrixRoom, joined: JoinedRoom): MatrixRoom {
  const events = stateEventsOf(joined);
  const { timeline } = joined;
  return withCounts(
    {
      ...room,
      fullyRead: fullyReadAfter(room.fullyRead, joined.account_data.events),
      receipts: applyReceiptEvents(room.receipts, joined.ephemeral.events),
      state: withSummaryOf(applyStateEvents(room.state, events), joined.summary),
      members: applyMemberEvents(room.members, events),
      timeline: appendSync(room.timeline, {
        events: timeline.events,
        limited: timeline.limited,
        prevBatch: timeline.prev_batch,
      }),
      typing: applyTypingEvents(room.typing, joined.ephemeral.events),
    },
    joined.unread_notifications,
  );
}
