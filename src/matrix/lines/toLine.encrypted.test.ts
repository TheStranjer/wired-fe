/**
 * Tests for the lines of encrypted events (WFE-389): one that could not be
 * decrypted is an `undecryptable` line with its reason, a decrypted message is
 * a plain line that carries the sender's trust, and encrypted events that make
 * no line (state, edits, reactions) make none.
 */
import { describe, expect, it } from 'vitest';

import { ME, messageEvent, roster, sent } from './lineFixtures';
import { toLine } from './toLine';
import type { TimelineEntry, TimelineEvent } from '../../state/matrixTimelineTypes';

const MEMBERS = roster({ [ME]: 'Lain' });

/** An encrypted event of {@link ME} with the outer {@link content}. */
function encrypted(content: Readonly<Record<string, unknown>> = {}): TimelineEvent {
  return { ...messageEvent('$e', content), type: 'm.room.encrypted' };
}

describe('the line of an encrypted event', () => {
  it.each(['waiting_key', 'before_join', 'untrusted_device', 'other'] as const)(
    'is an undecryptable line with the reason %s',
    (reason) => {
      const line = toLine(sent({ ...encrypted(), utd: reason }), MEMBERS, ME);

      expect(line).toStrictEqual({
        eventId: '$e',
        variant: 'undecryptable',
        sender: { userId: ME, name: 'Lain' },
        ts: 42,
        isOwn: true,
        pending: false,
        failed: false,
        redacted: false,
        edited: false,
        text: '',
        unsafeHtml: null,
        replyTo: null,
        undecryptable: reason,
      });
    },
  );

  it('reads as an unknown reason when decryption was never tried', () => {
    expect(toLine(sent(encrypted()), MEMBERS, ME)?.undecryptable).toBe('other');
  });

  it.each([
    ['an encrypted state event', { ...encrypted(), state_key: '' }],
    ['an encrypted edit', encrypted({ 'm.relates_to': { rel_type: 'm.replace' } })],
    ['an encrypted reaction', encrypted({ 'm.relates_to': { rel_type: 'm.annotation' } })],
  ])('is none for %s', (_name, event) => {
    expect(toLine(sent(event), MEMBERS, ME)).toBeNull();
  });

  it('is a line for an encrypted reply, whose relation is not an edit or a reaction', () => {
    const content = { 'm.relates_to': { 'm.in_reply_to': { event_id: '$a' } } };

    expect(toLine(sent(encrypted(content)), MEMBERS, ME)).toMatchObject({
      variant: 'undecryptable',
      replyTo: '$a',
    });
  });

  it('is a redacted line, not an undecryptable one, once the event was redacted', () => {
    const entry: TimelineEntry = { ...sent(encrypted()), redacted: true };

    expect(toLine(entry, MEMBERS, ME)).toMatchObject({
      variant: 'text',
      redacted: true,
      text: '',
    });
    expect(toLine(entry, MEMBERS, ME)?.undecryptable).toBeUndefined();
  });
});

describe('the trust of a decrypted line', () => {
  it.each(['grey', 'red'] as const)('carries a %s shield', (trust) => {
    const event = { ...messageEvent('$a', { msgtype: 'm.text', body: 'hi' }), trust };

    expect(toLine(sent(event), MEMBERS, ME)?.trust).toBe(trust);
  });

  it('carries none for a clear shield, or for an event that was never encrypted', () => {
    const clear = {
      ...messageEvent('$a', { msgtype: 'm.text', body: 'hi' }),
      trust: 'none',
    } as const;

    expect(toLine(sent(clear), MEMBERS, ME)).not.toHaveProperty('trust');
    expect(
      toLine(sent(messageEvent('$b', { msgtype: 'm.text', body: 'x' })), MEMBERS, ME),
    ).not.toHaveProperty('trust');
  });
});
