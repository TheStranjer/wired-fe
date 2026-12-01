/**
 * What a room window's log holds (WFE-367): the room's timeline as lines,
 * oldest first. A message is a {@link MatrixLine} (`toLine`) with every edit
 * of it applied (`applyEdit`), and a state event that has words is a muted
 * {@link MatrixStateLine} (`toStateLine`). Pure; nothing here renders.
 */

import { applyEdit } from '../../matrix/lines/applyEdit';
import { replacedId } from '../../matrix/lines/content';
import { priorContents } from '../../matrix/lines/stateReplay';
import type { MatrixStateLine } from '../../matrix/lines/stateTypes';
import { toLine } from '../../matrix/lines/toLine';
import { toStateLine } from '../../matrix/lines/toStateLine';
import type { MatrixLine } from '../../matrix/lines/types';
import { type MatrixReaction, reactionsByEvent } from '../../state/matrixReactions';
import { isEncrypted } from '../../state/matrixRoomInfo';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import type { TimelineEntry, TimelineEvent } from '../../state/matrixTimelineTypes';
import type { MatrixReply } from '../../views/MatrixReplyLine';

/** One line of a room window's log: a message or a state line. */
export type RoomItem = MatrixLine | MatrixStateLine;

/** Whether {@link item} is a state line rather than a message. */
export function isStateLine(item: RoomItem): item is MatrixStateLine {
  return 'kind' in item;
}

/** Whether {@link event} is an `m.replace` edit of a message. */
function isEdit(event: TimelineEvent): boolean {
  return event.type === 'm.room.message' && replacedId(event.content) !== null;
}

/** The entries of the timeline, oldest first. */
function entriesOf(room: MatrixRoom): readonly TimelineEntry[] {
  const { events, byId } = room.timeline;
  return events.map((id) => byId.get(id)).filter((entry) => entry !== undefined);
}

/** The message lines of {@link entries} by event id, every edit applied to the line it replaces. */
function messageLines(
  entries: readonly TimelineEntry[],
  room: MatrixRoom,
  me: string,
): ReadonlyMap<string, MatrixLine> {
  const lines = entries.flatMap((entry) => toLine(entry, room.members, me) ?? []);
  const edits = entries.map((entry) => entry.event).filter(isEdit);
  return new Map(edits.reduce(applyEdit, lines).map((line) => [line.eventId, line]));
}

/** {@link line} with the reactions counted for it, when there are any. */
function withReactions(
  line: MatrixLine,
  reactions: ReadonlyMap<string, readonly MatrixReaction[]>,
): MatrixLine {
  const found = reactions.get(line.eventId);
  return found === undefined ? line : { ...line, reactions: found };
}

/**
 * {@link line} marked as sent in the clear when {@link encrypted} (the room is)
 * and it was never decrypted (WFE-401): a message from before encryption was
 * turned on, or from a client that skipped it. An echo that is still unsent
 * and a deleted message have nothing to say about it.
 */
function withEncryption(line: MatrixLine, encrypted: boolean): MatrixLine {
  const clear = encrypted && line.trust === undefined && line.variant !== 'undecryptable';
  return clear && !line.pending && !line.failed && !line.redacted
    ? { ...line, unencrypted: true }
    : line;
}

/** The lines of {@link room}'s timeline for the user {@link me}, oldest first; a reaction is no line, it dresses the message it is on. */
export function roomItems(room: MatrixRoom, me: string): readonly RoomItem[] {
  const entries = entriesOf(room);
  const messages = messageLines(entries, room, me);
  const reactions = reactionsByEvent(room.timeline, me);
  const encrypted = isEncrypted(room.state);
  const prior = priorContents(entries.map((entry) => entry.event));
  return entries.flatMap((entry): readonly RoomItem[] => {
    const { event } = entry;
    const message = messages.get(event.event_id);
    if (message !== undefined) {
      return [withEncryption(withReactions(message, reactions), encrypted)];
    }
    const state = toStateLine(event, prior.get(event.event_id), room.members);
    return state === null ? [] : [state];
  });
}

/** The most characters of a message the line that answers it quotes. */
const EXCERPT_LENGTH = 60;

/** The first words of {@link text} on one line, cut with an ellipsis when it runs long. */
function excerptOf(text: string): string {
  const flat = text.replace(/\s+/gu, ' ').trim();
  return flat.length > EXCERPT_LENGTH ? `${flat.slice(0, EXCERPT_LENGTH)}…` : flat;
}

/** Whether {@link item} is a message that has a label: sent, not an echo, not a state line. */
export function isLabelled(item: RoomItem): item is MatrixLine {
  return !isStateLine(item) && !item.pending && !item.failed;
}

/**
 * The message {@link line} answers, for its reply line (WFE-385): who wrote it
 * and what it said when {@link items} still holds it (and it is not deleted),
 * else just its id; null when {@link line} answers nothing.
 */
export function replyOf(line: MatrixLine, items: readonly RoomItem[]): MatrixReply | null {
  const id = line.replyTo;
  if (id === null) {
    return null;
  }
  const answered = items.find(
    (item): item is MatrixLine => !isStateLine(item) && item.eventId === id,
  );
  const quoted =
    answered === undefined || answered.redacted
      ? null
      : { name: answered.sender.name, excerpt: excerptOf(answered.text) };
  return { eventId: id, quoted };
}
