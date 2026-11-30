/**
 * Maps a Matrix room message to a line (`m.room.message` msgtypes, rich
 * replies) and an encrypted event that could not be decrypted to an
 * `undecryptable` line (WFE-389). Pure: it reads the timeline entry, the
 * roster and the user's id, and renders nothing.
 */
import { dressed, messageText, replacedId, replyTarget } from './content';
import { shapeOf } from './media';
import type { MatrixLine, MatrixLineVariant, MatrixMedia } from './types';
import { isRecord } from '../../lib/guards';
import type { MatrixMembers } from '../../state/matrixMembers';
import { displayNameFor } from '../../state/matrixMembersNames';
import type { TimelineEntry, TimelineEvent } from '../../state/matrixTimelineTypes';

/** What a line says: its variant, text, unsafe HTML and media. */
type Body = {
  readonly variant: MatrixLineVariant;
  readonly text: string;
  readonly unsafeHtml: string | null;
  readonly media: MatrixMedia | null;
};

/** The reason the redaction of {@link entry} gave, or null when it gave none. */
function redactionReason(entry: TimelineEntry): string | null {
  const reason = entry.event.unsigned?.redacted_because?.content['reason'];
  return entry.redacted && typeof reason === 'string' && reason !== '' ? reason : null;
}

/** Whether the clear `m.relates_to` of an encrypted event makes it an edit or a reaction, which no line shows of itself. */
function isRelation(content: Readonly<Record<string, unknown>>): boolean {
  const relation = content['m.relates_to'];
  const type = isRecord(relation) ? relation['rel_type'] : undefined;
  return type === 'm.replace' || type === 'm.annotation';
}

/** Whether {@link event} is one of a line's own: a message that is no edit, or an encrypted event that is no edit or reaction. */
function hasLine(event: TimelineEvent): boolean {
  if (event.type === 'm.room.encrypted') {
    return event.state_key === undefined && !isRelation(event.content);
  }
  return event.type === 'm.room.message' && replacedId(event.content) === null;
}

/** What {@link entry} says: nothing when redacted, a marker when encrypted, else its message. */
function bodyOf(entry: TimelineEntry, name: string, replyTo: string | null): Body {
  const { event } = entry;
  if (entry.redacted) {
    return { variant: 'text', text: '', unsafeHtml: null, media: null };
  }
  if (event.type === 'm.room.encrypted') {
    return { variant: 'undecryptable', text: '', unsafeHtml: null, media: null };
  }
  const { variant, media } = shapeOf(event.content);
  return {
    variant,
    media,
    ...dressed(variant, name, messageText(event.content, replyTo !== null)),
  };
}

/** The fields of a line that only some lines have: a redaction reason, media, why it cannot be read, and the sender's trust. */
function extras(
  entry: TimelineEntry,
  body: Body,
): Partial<Pick<MatrixLine, 'redactedReason' | 'media' | 'undecryptable' | 'trust'>> {
  const reason = redactionReason(entry);
  const { event } = entry;
  const trust = event.trust === undefined || event.trust === 'none' ? null : event.trust;
  return {
    ...(reason === null ? {} : { redactedReason: reason }),
    ...(body.media === null ? {} : { media: body.media }),
    ...(body.variant === 'undecryptable' ? { undecryptable: event.utd ?? 'other' } : {}),
    ...(trust === null ? {} : { trust }),
  };
}

/**
 * The line for `entry`, or null when the entry is not a line of its own: an
 * event other than `m.room.message` or `m.room.encrypted`, an `m.replace` edit
 * (apply those with `applyEdit`), or an encrypted edit or reaction that is not
 * decrypted. Redacted messages keep their line, with no text.
 */
export function toLine(
  entry: TimelineEntry,
  members: MatrixMembers,
  me: string,
): MatrixLine | null {
  const { event } = entry;
  if (!hasLine(event)) {
    return null;
  }
  const name = displayNameFor(members, event.sender);
  const replyTo = replyTarget(event.content);
  const body = bodyOf(entry, name, replyTo);
  return {
    eventId: event.event_id,
    variant: body.variant,
    sender: { userId: event.sender, name },
    ts: event.origin_server_ts,
    isOwn: event.sender === me,
    pending: entry.state === 'pending',
    failed: entry.state === 'failed',
    redacted: entry.redacted,
    edited: false,
    text: body.text,
    unsafeHtml: body.unsafeHtml,
    replyTo,
    ...extras(entry, body),
  };
}
