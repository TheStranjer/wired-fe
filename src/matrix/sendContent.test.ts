/**
 * Tests for the content of a sent Matrix message (WFE-385): plain text and
 * Markdown, a reply with its relation and the mention of the sender it
 * answers, and an edit with its `m.new_content`, `* ` body and `m.replace`
 * relation.
 */
import { describe, expect, it } from 'vitest';

import { messageContent } from './sendContent';

const TEXT = { text: 'hello', msgtype: 'm.text' } as const;
const HTML = {
  format: 'org.matrix.custom.html',
  formatted_body: '<strong>hello</strong>',
} as const;

describe(messageContent, () => {
  it('is the msgtype and the body for plain text', () => {
    expect(messageContent(TEXT, undefined)).toStrictEqual({ msgtype: 'm.text', body: 'hello' });
  });

  it('adds the HTML of Markdown and keeps the text as the body', () => {
    expect(messageContent({ text: '**hello**', msgtype: 'm.emote' }, undefined)).toStrictEqual({
      msgtype: 'm.emote',
      body: '**hello**',
      ...HTML,
    });
  });

  it('answers a message with m.in_reply_to and mentions the sender it answers, with no fallback', () => {
    const relation = { kind: 'reply', eventId: '$a', userId: '@bob:wired.example' } as const;

    expect(messageContent(TEXT, relation)).toStrictEqual({
      msgtype: 'm.text',
      body: 'hello',
      'm.relates_to': { 'm.in_reply_to': { event_id: '$a' } },
      'm.mentions': { user_ids: ['@bob:wired.example'] },
    });
  });

  it('replaces a message with an m.replace event holding the new content and a starred body', () => {
    expect(messageContent(TEXT, { kind: 'edit', eventId: '$a' })).toStrictEqual({
      msgtype: 'm.text',
      body: '* hello',
      'm.new_content': { msgtype: 'm.text', body: 'hello' },
      'm.relates_to': { rel_type: 'm.replace', event_id: '$a' },
    });
  });

  it('stars the HTML of an edited message too, and keeps it clean in the new content', () => {
    const content = messageContent(
      { text: '**hello**', msgtype: 'm.text' },
      {
        kind: 'edit',
        eventId: '$a',
      },
    );

    expect(content).toMatchObject({
      body: '* **hello**',
      format: 'org.matrix.custom.html',
      formatted_body: '* <strong>hello</strong>',
      'm.new_content': { body: '**hello**', ...HTML },
    });
  });
});
