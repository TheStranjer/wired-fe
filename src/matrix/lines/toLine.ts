/**
 * Maps a Matrix room message to a line (`m.room.message` msgtypes, rich
 * replies). Pure: it reads the timeline entry, the roster and the user's id,
 * and renders nothing.
 */
import { dressed, messageText, replacedId, replyTarget } from './content';
import { shapeOf } from './media';
import type { MatrixLine } from './types';
import type { MatrixMembers } from '../../state/matrixMembers';
import { displayNameFor } from '../../state/matrixMembersNames';
import type { TimelineEntry } from '../../state/matrixTimelineTypes';

/** The reason the redaction of {@link entry} gave, or null when it gave none. */
function redactionReason(entry: TimelineEntry): string | null {
  const reason = entry.event.unsigned?.redacted_because?.content['reason'];
  return entry.redacted && typeof reason === 'string' && reason !== '' ? reason : null;
}

/**
 * The line for `entry`, or null when the entry is not a line of its own: an
 * event other than `m.room.message`, or an `m.replace` edit (apply those with
 * `applyEdit`). Redacted messages keep their line, with no text.
 */
export function toLine(
  entry: TimelineEntry,
  members: MatrixMembers,
  me: string,
): MatrixLine | null {
  const { event } = entry;
  if (event.type !== 'm.room.message' || replacedId(event.content) !== null) {
    return null;
  }
  const name = displayNameFor(members, event.sender);
  const replyTo = replyTarget(event.content);
  const { variant, media } = entry.redacted
    ? { variant: 'text' as const, media: null }
    : shapeOf(event.content);
  const { text, unsafeHtml } = entry.redacted
    ? { text: '', unsafeHtml: null }
    : dressed(variant, name, messageText(event.content, replyTo !== null));
  const reason = redactionReason(entry);
  return {
    eventId: event.event_id,
    variant,
    sender: { userId: event.sender, name },
    ts: event.origin_server_ts,
    isOwn: event.sender === me,
    pending: entry.state === 'pending',
    failed: entry.state === 'failed',
    redacted: entry.redacted,
    edited: false,
    text,
    unsafeHtml,
    replyTo,
    ...(reason === null ? {} : { redactedReason: reason }),
    ...(media === null ? {} : { media }),
  };
}
