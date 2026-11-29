/**
 * The notifications one `/sync` response brings (WFE-381): every message of a
 * joined room that {@link mentionsMe} says is for the user becomes a
 * `matrix_mention` notification, the line the notifications window and the
 * feeds that include notifications show. A room the reader is looking at
 * (focused and scrolled to the bottom, see ./roomFocus) makes none, since they
 * read the message as it lands. The room is looked at as it stands after the
 * response, so its name and the user's display name are the new ones.
 * Pure but for that one question of focus.
 */
import { messageText, replyTarget } from './lines/content';
import { matrixAccount } from './mentionAccount';
import { mentionsMe } from './mentions';
import { isRoomFocused } from './roomFocus';
import type { MatrixSession } from './session';
import type { SyncResponse } from '../api/schemas/matrix/sync';
import type { SyncClientEvent } from '../api/schemas/matrix/syncEvents';
import type { Notification } from '../api/schemas/notification';
import type { MatrixMentionsAction } from '../state/matrixActions';
import { displayNameFor } from '../state/matrixMembersNames';
import { roomName } from '../state/matrixRoomName';
import { canPingRoom } from '../state/matrixRoomPower';
import { type MatrixRoom, applyJoinedRoom, emptyRoom } from '../state/matrixSyncRoom';

/** Whose mentions to find: the account, the user it is on Matrix, and the rooms before the response. */
type MentionScope = {
  readonly accountKey: string;
  /** The account's Matrix user id. */
  readonly me: string;
  /** The account's joined rooms as they stood before the response. */
  readonly rooms: ReadonlyMap<string, MatrixRoom>;
};

/** The moment {@link ts} (ms since the epoch) names as an ISO string; the epoch when it is no date. */
function isoOf(ts: number): string {
  const date = new Date(ts);
  return (Number.isNaN(date.getTime()) ? new Date(0) : date).toISOString();
}

/** The notification {@link event} of {@link room} makes. */
function notificationOf(room: MatrixRoom, me: string, event: SyncClientEvent): Notification {
  const at = isoOf(event.origin_server_ts);
  const { text } = messageText(event.content, replyTarget(event.content) !== null);
  return {
    id: `matrix:${event.event_id}`,
    type: 'matrix_mention',
    kind: 'matrix_mention',
    created_at: at,
    account: matrixAccount(event.sender, displayNameFor(room.members, event.sender), at),
    status: null,
    emoji: null,
    report: null,
    chat_message: null,
    matrix: {
      roomId: room.state.roomId,
      roomName: roomName(room.state, me),
      eventId: event.event_id,
      body: text,
    },
  };
}

/** The names {@link me} goes by in {@link room}: the display name the room's member event gives. */
function namesOf(room: MatrixRoom, me: string): readonly string[] {
  const name = room.members.byUserId.get(me)?.displayName;
  return name === undefined ? [] : [name];
}

/** Whether {@link event} of {@link room} mentions {@link me}. */
function isMention(room: MatrixRoom, me: string, event: SyncClientEvent): boolean {
  const mayPingRoom = canPingRoom(room.state, event.sender);
  return mentionsMe({ ...event, mayPingRoom }, me, namesOf(room, me));
}

/**
 * The mention notifications of {@link response} for the account {@link scope}
 * names, oldest first. The `rooms.join` entries are the only place messages
 * arrive; an invite or a left room makes none.
 */
function mentionNotifications(
  scope: MentionScope,
  response: SyncResponse,
): readonly Notification[] {
  const found: Notification[] = [];
  for (const [roomId, joined] of Object.entries(response.rooms.join)) {
    if (isRoomFocused(scope.accountKey, roomId)) {
      continue;
    }
    const room = applyJoinedRoom(scope.rooms.get(roomId) ?? emptyRoom(roomId), joined);
    for (const event of joined.timeline.events) {
      if (isMention(room, scope.me, event)) {
        found.push(notificationOf(room, scope.me, event));
      }
    }
  }
  return found;
}

/**
 * The action that carries the mentions of {@link response} to the app state:
 * none when no message mentions the account {@link session} belongs to.
 * {@link rooms} are the account's joined rooms as they stood before the response.
 */
export function mentionActions(
  session: MatrixSession,
  rooms: ReadonlyMap<string, MatrixRoom>,
  response: SyncResponse,
): readonly MatrixMentionsAction[] {
  const { accountKey, userId } = session;
  const notifications = mentionNotifications({ accountKey, me: userId, rooms }, response);
  return notifications.length === 0 ? [] : [{ type: 'matrixMentions', accountKey, notifications }];
}
