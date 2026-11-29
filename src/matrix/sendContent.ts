/**
 * The `content` of an `m.room.message` the user sends (WFE-371, WFE-385): the
 * text, its HTML when it holds Markdown, and the relation to another message.
 * A reply carries `m.relates_to.m.in_reply_to` and mentions the sender it
 * answers (`m.mentions`; no fallback body, spec v1.13 dropped it). An edit is
 * a new event whose `m.new_content` holds the message, whose body is the new
 * text behind `* ` as old clients show it, and whose `m.relates_to` is an
 * `m.replace` of the original (`event_replacements`). Pure.
 */
import { markdownToHtml } from '../lib/matrixMarkdown';
import type { MatrixRelation } from '../state/draft';

/** What a message says: its text and whether it is a plain message or an action. */
export type MessageText = {
  readonly text: string;
  readonly msgtype: 'm.text' | 'm.emote';
};

/** The message itself: the `msgtype`, the text as `body`, and the HTML of Markdown. */
function plainContent(message: MessageText): Record<string, unknown> {
  const html = markdownToHtml(message.text);
  return {
    msgtype: message.msgtype,
    body: message.text,
    ...(html === null ? {} : { format: 'org.matrix.custom.html', formatted_body: html }),
  };
}

/** The new message of an edit, with the `* ` that tells clients without edits it is a correction. */
function replacement(message: MessageText, eventId: string): Record<string, unknown> {
  const content = plainContent(message);
  const html = content['formatted_body'];
  return {
    ...content,
    body: `* ${message.text}`,
    ...(typeof html === 'string' ? { formatted_body: `* ${html}` } : {}),
    'm.new_content': content,
    'm.relates_to': { rel_type: 'm.replace', event_id: eventId },
  };
}

/** The `content` that sends {@link message}, answering or replacing another message when {@link relation} says. */
export function messageContent(
  message: MessageText,
  relation: MatrixRelation | undefined,
): Record<string, unknown> {
  switch (relation?.kind) {
    case undefined:
      return plainContent(message);
    case 'reply':
      return {
        ...plainContent(message),
        'm.relates_to': { 'm.in_reply_to': { event_id: relation.eventId } },
        'm.mentions': { user_ids: [relation.userId] },
      };
    case 'edit':
      return replacement(message, relation.eventId);
  }
}
