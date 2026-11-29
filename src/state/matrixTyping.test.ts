/**
 * Tests for the typing model: the latest `m.typing` replaces the list.
 */
import { describe, expect, it } from 'vitest';

import { applyTypingEvents } from './matrixTyping';

describe(applyTypingEvents, () => {
  it('replaces the list with the latest m.typing event', () => {
    const events = [
      { type: 'm.typing', content: { user_ids: ['@a:x'] } },
      { type: 'm.typing', content: { user_ids: ['@b:x', '@c:x'] } },
    ];

    expect(applyTypingEvents(['@old:x'], events)).toStrictEqual(['@b:x', '@c:x']);
  });

  it('empties the list when the event names nobody', () => {
    expect(
      applyTypingEvents(['@a:x'], [{ type: 'm.typing', content: { user_ids: [] } }]),
    ).toStrictEqual([]);
  });

  it('keeps the list when there is no m.typing event', () => {
    const current = ['@a:x'];

    expect(applyTypingEvents(current, [])).toBe(current);
    expect(applyTypingEvents(current, [{ type: 'm.receipt', content: {} }])).toBe(current);
  });

  it('reads a malformed list as nobody and skips ids that are not strings', () => {
    expect(
      applyTypingEvents(['@a:x'], [{ type: 'm.typing', content: { user_ids: 'bob' } }]),
    ).toStrictEqual([]);
    expect(
      applyTypingEvents([], [{ type: 'm.typing', content: { user_ids: ['@a:x', 7, ''] } }]),
    ).toStrictEqual(['@a:x']);
  });
});
