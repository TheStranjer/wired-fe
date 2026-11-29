/**
 * Tests for the mention rules (WFE-381): `m.mentions.user_ids`, `m.mentions.room`
 * with its power-level condition, the legacy body match for a message without
 * `m.mentions` (user id, display name as a whole word, reply fallback ignored),
 * and the events that never mention: your own, edits and non-messages.
 */
import { describe, expect, it } from 'vitest';

import { type MentionEvent, mentionsMe } from './mentions';

const ME = '@lain:wired.example';
const BOB = '@bob:wired.example';
const NAMES = ['Lain'];

/** A message from bob with {@link content}. */
function message(
  content: Record<string, unknown>,
  extra: Partial<MentionEvent> = {},
): MentionEvent {
  return { type: 'm.room.message', sender: BOB, content, ...extra };
}

/** Whether a text message with {@link body} (and {@link more} content) mentions lain. */
function says(body: string, more: Record<string, unknown> = {}): boolean {
  return mentionsMe(message({ msgtype: 'm.text', body, ...more }), ME, NAMES);
}

describe('m.mentions.user_ids', () => {
  it('mentions the user the list names', () => {
    expect(says('hi', { 'm.mentions': { user_ids: [BOB, ME] } })).toBe(true);
  });

  it('does not mention a user the list leaves out, even when the body names them', () => {
    expect(says('hi @lain:wired.example Lain', { 'm.mentions': { user_ids: [BOB] } })).toBe(false);
    expect(says('hi Lain', { 'm.mentions': {} })).toBe(false);
    expect(says('hi Lain', { 'm.mentions': { user_ids: 'lain' } })).toBe(false);
  });

  it('treats an m.mentions that is not an object as absent', () => {
    expect(says('hi Lain', { 'm.mentions': ['lain'] })).toBe(true);
    expect(says('hi Lain', { 'm.mentions': 'lain' })).toBe(true);
  });
});

describe('m.mentions.room', () => {
  const room = { 'm.mentions': { room: true } };

  it('mentions everyone when the sender may ping the room', () => {
    expect(mentionsMe(message(room, { mayPingRoom: true }), ME, NAMES)).toBe(true);
  });

  it('mentions nobody when the sender may not, or the power levels were not asked', () => {
    expect(mentionsMe(message(room, { mayPingRoom: false }), ME, NAMES)).toBe(false);
    expect(mentionsMe(message(room), ME, NAMES)).toBe(false);
  });

  it('needs room to be true', () => {
    const no = message({ 'm.mentions': { room: 'yes' } }, { mayPingRoom: true });

    expect(mentionsMe(no, ME, NAMES)).toBe(false);
  });
});

describe('the legacy body rule, for a message without m.mentions', () => {
  it('mentions the user whose id the body holds', () => {
    expect(says('ping @lain:wired.example please')).toBe(true);
  });

  it('mentions the user whose display name the body holds as a whole word, in any case', () => {
    expect(says('hey Lain, look')).toBe(true);
    expect(says('hey lain')).toBe(true);
    expect(says('hey, (lain)')).toBe(true);
  });

  it('does not match a display name inside a longer word', () => {
    expect(says('plainly said')).toBe(false);
    expect(says('lain_2 is here')).toBe(false);
  });

  it('matches display names with regular-expression characters literally', () => {
    const names = ['l.a+in'];

    expect(mentionsMe(message({ body: 'hi l.a+in' }), ME, names)).toBe(true);
    expect(mentionsMe(message({ body: 'hi lxaain' }), ME, names)).toBe(false);
  });

  it('skips empty display names and trims the others', () => {
    expect(mentionsMe(message({ body: 'hello  world' }), ME, ['', '  '])).toBe(false);
    expect(mentionsMe(message({ body: 'hi lain' }), ME, [' lain '])).toBe(true);
  });

  it('does not mention anyone in a message with no body', () => {
    expect(mentionsMe(message({ msgtype: 'm.image' }), ME, NAMES)).toBe(false);
  });

  it('reads the words after a reply fallback, not the quoted lines', () => {
    const reply = {
      body: '> <@lain:wired.example> earlier\n\nsounds good',
      'm.relates_to': { 'm.in_reply_to': { event_id: '$earlier' } },
    };

    expect(says(reply.body, { 'm.relates_to': reply['m.relates_to'] })).toBe(false);
    expect(says('> quoted\n\nLain, sounds good', { 'm.relates_to': reply['m.relates_to'] })).toBe(
      true,
    );
  });
});

describe('what never mentions the user', () => {
  it('ignores their own messages', () => {
    const own = message({ body: 'note to self @lain:wired.example' }, { sender: ME });

    expect(mentionsMe(own, ME, NAMES)).toBe(false);
  });

  it('ignores an edit, whose new content names the user', () => {
    const edit = message({
      body: '* hi @lain:wired.example',
      'm.new_content': { body: 'hi @lain:wired.example', 'm.mentions': { user_ids: [ME] } },
      'm.mentions': { user_ids: [ME] },
      'm.relates_to': { rel_type: 'm.replace', event_id: '$orig' },
    });

    expect(mentionsMe(edit, ME, NAMES)).toBe(false);
  });

  it('counts another relation, such as a thread, as a message', () => {
    expect(says('Lain?', { 'm.relates_to': { rel_type: 'm.thread', event_id: '$root' } })).toBe(
      true,
    );
  });

  it('ignores events that are not room messages', () => {
    const reaction: MentionEvent = {
      type: 'm.room.encrypted',
      sender: BOB,
      content: { body: '@lain:wired.example' },
    };

    expect(mentionsMe(reaction, ME, NAMES)).toBe(false);
  });
});
