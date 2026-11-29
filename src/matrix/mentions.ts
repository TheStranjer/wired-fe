/**
 * Whether a Matrix message mentions the user (WFE-381; client-server API
 * `modules/mentions`, push rules). A message with an `m.mentions` object says
 * who it is for: its `user_ids`, or the whole room when `room` is true and the
 * sender may ping the room. A message without `m.mentions` is an older client's:
 * the push rules' legacy behaviour reads its body for the user id or a display
 * name. Your own messages and edits (`m.replace`) never mention you. Pure.
 */
import { messageText, replyTarget } from './lines/content';
import { isRecord } from '../lib/guards';

/** The part of a room message this reads, and whether its sender may ping the room. */
export type MentionEvent = {
  readonly type: string;
  readonly sender: string;
  readonly content: Readonly<Record<string, unknown>>;
  /** The sender has the power level `notifications.room` asks for; absent counts as no. */
  readonly mayPingRoom?: boolean;
};

/** A name as a pattern that matches it whole: not inside a longer word. */
function wholeWord(name: string): RegExp {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/gu, String.raw`\$&`);
  return new RegExp(String.raw`(?<![\p{L}\p{N}_])${escaped}(?![\p{L}\p{N}_])`, 'iu');
}

/** Whether the content replaces an earlier event. */
function isEdit(content: MentionEvent['content']): boolean {
  const relation = content['m.relates_to'];
  return isRecord(relation) && relation['rel_type'] === 'm.replace';
}

/** Whether the `m.mentions` object names {@link me}, or the room when the sender may ping it. */
function mentionedIn(
  mentions: Readonly<Record<string, unknown>>,
  me: string,
  mayPingRoom: boolean,
): boolean {
  const ids = mentions['user_ids'];
  return (Array.isArray(ids) && ids.includes(me)) || (mentions['room'] === true && mayPingRoom);
}

/** The legacy rule: the body holds the user id, or one of the display names as a word. */
function legacyMention(
  content: MentionEvent['content'],
  me: string,
  names: readonly string[],
): boolean {
  const { text } = messageText(content, replyTarget(content) !== null);
  return (
    text.includes(me) ||
    names.some((name) => name.trim() !== '' && wholeWord(name.trim()).test(text))
  );
}

/**
 * Whether {@link event} mentions {@link me} (a Matrix user id) who is shown as
 * any of {@link myDisplayNames}. An event that is not a room message, is
 * {@link me}'s own or edits another one does not.
 */
export function mentionsMe(
  event: MentionEvent,
  me: string,
  myDisplayNames: readonly string[],
): boolean {
  const { content } = event;
  if (event.type !== 'm.room.message' || event.sender === me || isEdit(content)) {
    return false;
  }
  const mentions = content['m.mentions'];
  return isRecord(mentions) && !Array.isArray(mentions)
    ? mentionedIn(mentions, me, event.mayPingRoom === true)
    : legacyMention(content, me, myDisplayNames);
}
