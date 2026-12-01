/**
 * The focus history list: what moving focus remembers and what stays open.
 */
import { describe, expect, it } from 'vitest';

import { pushFocus, stillOpen } from './focusHistory';

describe(pushFocus, () => {
  it('starts a history with the pane that had focus', () => {
    expect(pushFocus(undefined, 'p1', 'p2')).toStrictEqual(['p1']);
  });

  it('remembers nothing when no pane had focus or focus did not move', () => {
    expect(pushFocus(['p1'], null, 'p2')).toStrictEqual(['p1']);
    expect(pushFocus(['p1'], 'p2', 'p2')).toStrictEqual(['p1']);
  });

  it('keeps each pane once, most recent last, and never the focused one', () => {
    expect(pushFocus(['p1', 'p2', 'p3'], 'p1', 'p3')).toStrictEqual(['p2', 'p1']);
  });

  it('keeps only the most recent sixteen', () => {
    const history = Array.from({ length: 16 }, (_, i) => `a${String(i)}`);
    const grown = pushFocus(history, 'b', 'c');

    expect(grown).toHaveLength(16);
    expect(grown.at(0)).toBe('a1');
    expect(grown.at(-1)).toBe('b');
  });
});

describe(stillOpen, () => {
  it('drops the panes that are closed', () => {
    expect(stillOpen(['p1', 'p2', 'p3'], (id) => id !== 'p2')).toStrictEqual(['p1', 'p3']);
  });

  it('is empty without a history', () => {
    expect(stillOpen(undefined, () => true)).toStrictEqual([]);
  });
});
