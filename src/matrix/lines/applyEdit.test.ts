/** Tests for applying an `m.replace` edit to the lines. */
import { describe, expect, it } from 'vitest';

import { applyEdit } from './applyEdit';
import { ME, messageEvent, roster, sent } from './lineFixtures';
import { toLine } from './toLine';
import type { MatrixLine } from './types';

const MEMBERS = roster({ [ME]: 'Lain' });

function lineOf(id: string, content: Record<string, unknown>): MatrixLine[] {
  return [toLine(sent(messageEvent(id, content)), MEMBERS, ME)].filter((line) => line !== null);
}

function edit(target: string, newContent: unknown, sender = ME): ReturnType<typeof messageEvent> {
  return messageEvent(
    '$edit',
    {
      msgtype: 'm.text',
      body: '* ignored',
      'm.new_content': newContent,
      'm.relates_to': { rel_type: 'm.replace', event_id: target },
    },
    sender,
  );
}

describe(applyEdit, () => {
  it('replaces the text of the original and marks it edited', () => {
    const lines = [
      ...lineOf('$a', { msgtype: 'm.text', body: 'old' }),
      ...lineOf('$b', { msgtype: 'm.text', body: 'other' }),
    ];
    const html = {
      msgtype: 'm.text',
      body: 'new',
      format: 'org.matrix.custom.html',
      formatted_body: '<b>new</b>',
    };
    const next = applyEdit(lines, edit('$a', html));

    expect(next[0]).toMatchObject({ text: 'new', unsafeHtml: '<b>new</b>', edited: true });
    expect(next[1]).toBe(lines[1]);
  });

  it('keeps the emote prefix and the reply of the original', () => {
    const original = {
      msgtype: 'm.emote',
      body: 'waves',
      'm.relates_to': { 'm.in_reply_to': { event_id: '$q' } },
    };
    const next = applyEdit(
      lineOf('$a', original),
      edit('$a', { msgtype: 'm.emote', body: 'bows' }),
    );

    expect(next[0]).toMatchObject({ text: '* Lain bows', replyTo: '$q', edited: true });
  });

  it('leaves the lines alone when the edit does not apply', () => {
    const lines = lineOf('$a', { msgtype: 'm.text', body: 'old' });
    const good = { msgtype: 'm.text', body: 'new' };
    const notAnEdit = messageEvent('$x', { msgtype: 'm.text', body: 'plain' });

    expect(applyEdit(lines, notAnEdit)).toBe(lines);
    expect(applyEdit(lines, edit('$a', 'nope'))).toBe(lines);
    expect(applyEdit(lines, edit('$a', { msgtype: 'm.text' }))).toBe(lines);
    expect(applyEdit(lines, edit('$a', good, '@eiri:wired.example'))[0]).toBe(lines[0]);
    expect(applyEdit(lines, edit('$zzz', good))[0]).toBe(lines[0]);
  });

  it('does not edit a redacted line', () => {
    const redacted = lineOf('$a', { msgtype: 'm.text', body: 'old' }).map((line) => ({
      ...line,
      redacted: true,
      text: '',
    }));
    const next = applyEdit(redacted, edit('$a', { msgtype: 'm.text', body: 'new' }));

    expect(next[0]).toBe(redacted[0]);
  });
});
