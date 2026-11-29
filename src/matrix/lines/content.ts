/**
 * Reads the text out of an `m.room.message` content object: the body, the
 * formatted body when it is HTML, and the reply a message answers with its
 * fallback removed (`rich_replies`, `event_replacements`).
 */
import type { MatrixLineVariant } from './types';
import { escapeHtml } from '../../lib/escapeHtml';
import { isRecord } from '../../lib/guards';

/** The `format` value that marks `formatted_body` as HTML. */
const HTML_FORMAT = 'org.matrix.custom.html';

/** The reply fallback of an HTML body: a leading `<mx-reply>` element. */
const HTML_FALLBACK = /^\s*<mx-reply>[\s\S]*?<\/mx-reply>/iu;

/** What a message says, before the variant dresses it. */
type MessageText = {
  readonly text: string;
  readonly unsafeHtml: string | null;
};

/** A value as a plain object, or null. */
function recordOf(value: unknown): Readonly<Record<string, unknown>> | null {
  return isRecord(value) && !Array.isArray(value) ? value : null;
}

/** The event id `m.relates_to.m.in_reply_to` names, or null when the message is no reply. */
export function replyTarget(content: Readonly<Record<string, unknown>>): string | null {
  const reply = recordOf(recordOf(content['m.relates_to'])?.['m.in_reply_to']);
  const id = reply?.['event_id'];
  return typeof id === 'string' ? id : null;
}

/** The leading `> ` quoted lines of a reply fallback, and the blank line after them. */
const QUOTED_FALLBACK = /^(?:>[^\n]*(?:\n|$))+\n?/u;

/** `body` without its reply fallback. */
function stripQuoted(body: string): string {
  return body.replace(QUOTED_FALLBACK, '');
}

/** The body: a string, else empty. */
function bodyOf(content: Readonly<Record<string, unknown>>): string {
  const body = content['body'];
  return typeof body === 'string' ? body : '';
}

/** The `formatted_body` when `format` says it is HTML, else null. */
function htmlOf(content: Readonly<Record<string, unknown>>): string | null {
  const html = content['formatted_body'];
  return content['format'] === HTML_FORMAT && typeof html === 'string' && html !== '' ? html : null;
}

/** The text and unsafe HTML of `content`; with `isReply`, the reply fallback is cut from both. */
export function messageText(
  content: Readonly<Record<string, unknown>>,
  isReply: boolean,
): MessageText {
  const body = bodyOf(content);
  const html = htmlOf(content);
  return {
    text: isReply ? stripQuoted(body) : body,
    unsafeHtml: isReply && html !== null ? html.replace(HTML_FALLBACK, '') : html,
  };
}

/** The text of an emote line: `* name body`, in HTML too, where the name is escaped. */
export function dressed(
  variant: MatrixLineVariant,
  name: string,
  { text, unsafeHtml }: MessageText,
): MessageText {
  if (variant !== 'emote') {
    return { text, unsafeHtml };
  }
  return {
    text: `* ${name} ${text}`,
    unsafeHtml: unsafeHtml === null ? null : `* ${escapeHtml(name)} ${unsafeHtml}`,
  };
}

/** The variant a `msgtype` gives a line. */
export function variantOf(msgtype: unknown): MatrixLineVariant {
  switch (msgtype) {
    case 'm.text':
      return 'text';
    case 'm.notice':
      return 'notice';
    case 'm.emote':
      return 'emote';
    default:
      return 'unsupported';
  }
}

/** The `m.new_content` of an `m.replace` event, or null. */
export function newContentOf(
  content: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> | null {
  return recordOf(content['m.new_content']);
}

/** The event id an `m.replace` event replaces, or null when the event is no edit. */
export function replacedId(content: Readonly<Record<string, unknown>>): string | null {
  const relation = recordOf(content['m.relates_to']);
  const id = relation?.['event_id'];
  return relation?.['rel_type'] === 'm.replace' && typeof id === 'string' ? id : null;
}
