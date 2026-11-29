/**
 * Maps a Matrix state event to a muted info line (`* alice joined`). Pure:
 * it reads the event, what it replaced and the roster, and renders nothing.
 */
import {
  createdText,
  encryptionText,
  historyText,
  joinRuleText,
  replacementOf,
  tombstoneText,
} from './stateEvents';
import { memberText, membershipChangeOf } from './stateMember';
import { powerText } from './statePower';
import { aliasText, avatarText, nameText, topicText } from './stateRoom';
import type { MatrixStateLine, StateContent, StateContext, StateHandler } from './stateTypes';
import type { MatrixMembers } from '../../state/matrixMembers';
import { displayNameFor } from '../../state/matrixMembersNames';
import type { TimelineEvent } from '../../state/matrixTimelineTypes';

/** The handler of each state event type this module knows. */
const HANDLERS: ReadonlyMap<string, StateHandler> = new Map([
  ['m.room.member', memberText],
  ['m.room.name', nameText],
  ['m.room.topic', topicText],
  ['m.room.avatar', avatarText],
  ['m.room.canonical_alias', aliasText],
  ['m.room.join_rules', joinRuleText],
  ['m.room.history_visibility', historyText],
  ['m.room.power_levels', powerText],
  ['m.room.encryption', encryptionText],
  ['m.room.create', createdText],
  ['m.room.tombstone', tombstoneText],
]);

/** The line that shows {@link text} for the event of {@link context}. */
function lineOf(context: StateContext, text: string): MatrixStateLine {
  const { event } = context;
  return {
    kind: 'state',
    eventId: event.event_id,
    sender: { userId: event.sender, name: context.by },
    ts: event.origin_server_ts,
    text: `* ${text}`,
    membershipChange: event.type === 'm.room.member' ? membershipChangeOf(context) : null,
    replacementRoomId: event.type === 'm.room.tombstone' ? replacementTarget(event.content) : null,
  };
}

/** The room a tombstone points to, or null when it names none. */
function replacementTarget(content: StateContent): string | null {
  return replacementOf(content) ?? null;
}

/**
 * The line for a state event, or null when the event is not state, has a type
 * this client does not describe, or changes nothing worth a line (a repeated
 * name, a re-sent member event). `prevContent` is the event's
 * `unsigned.prev_content`, what the state held before.
 */
export function toStateLine(
  event: TimelineEvent,
  prevContent: StateContent | undefined,
  members: MatrixMembers,
): MatrixStateLine | null {
  const handler = HANDLERS.get(event.type);
  if (handler === undefined || event.state_key === undefined) {
    return null;
  }
  const by = displayNameFor(members, event.sender);
  const context: StateContext = {
    event,
    prev: prevContent ?? {},
    members,
    stateKey: event.state_key,
    by,
  };
  const text = handler(context);
  return text === null ? null : lineOf(context, text);
}
