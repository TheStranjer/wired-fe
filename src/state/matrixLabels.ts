/**
 * The short labels (`a0`, `a1`…, AGENTS.md "Every post has a short label") of
 * the messages of a Matrix room, for the commands that name one (WFE-387,
 * `/copy a3`). A room window has no label book of its own: the n-th message
 * of the room's timeline, oldest first, edits (`m.replace`) and other event
 * types left out, is labelled as the n-th post of a book is. Pure.
 */

import type { MatrixRoom } from './matrixSyncRoom';
import { isRecord } from '../lib/guards';
import { labelForIndex } from '../windows/labels';

/** Whether {@link content} is an `m.replace` edit of another message. */
function isReplacement(content: Readonly<Record<string, unknown>>): boolean {
  const relation = content['m.relates_to'];
  return isRecord(relation) && relation['rel_type'] === 'm.replace';
}

/** The ids of the messages of {@link room}'s timeline, oldest first. */
function messageIds(room: MatrixRoom): readonly string[] {
  return room.timeline.events.filter((id) => {
    const event = room.timeline.byId.get(id)?.event;
    return event?.type === 'm.room.message' && !isReplacement(event.content);
  });
}

/** The id of the message of {@link room} that {@link label} (any case) names, or null when it names none. */
export function eventForLabel(room: MatrixRoom, label: string): string | null {
  const wanted = label.toLowerCase();
  return messageIds(room).find((_id, index) => labelForIndex(index) === wanted) ?? null;
}
