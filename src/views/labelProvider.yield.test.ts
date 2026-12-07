/**
 * Tests for {@link yieldingWhenEmpty} (WFE-486): a label provider that steps
 * aside when the word at the end of the line has no label to offer, so the
 * next provider is asked, and that keeps its word otherwise.
 */
import { describe, expect, it } from 'vitest';

import { labelProvider, yieldingWhenEmpty } from './labelProvider';
import { sessionWith } from '../test/completionSessions';
import { status } from '../test/fixtures';

/** The provider over a session with the labels `a0` and `a1`, for `/fav` and `/mute`. */
const PROVIDER = yieldingWhenEmpty(
  labelProvider(sessionWith({ statuses: [status('b'), status('a')] }), new Set(['fav', 'mute'])),
);

describe(yieldingWhenEmpty, () => {
  it('keeps a word that has a label to offer', () => {
    expect(PROVIDER.accepts('a', false, '/fav a')).toBe(true);
    expect(PROVIDER.accepts('', false, '/fav ')).toBe(true);
    expect(PROVIDER.accepts('[a', false, '/home [a')).toBe(true);
  });

  it('steps aside for a word with no label to offer', () => {
    expect(PROVIDER.accepts('z', false, '/fav z')).toBe(false);
    expect(PROVIDER.accepts('[z', false, '/home [z')).toBe(false);
  });

  it('steps aside for the word after the first argument', () => {
    expect(PROVIDER.accepts('', false, '/mute a0 ')).toBe(false);
    expect(PROVIDER.accepts('3', false, '/mute a0 3')).toBe(false);
  });

  it('still takes a word that has text after it, where the caret is mid-line', () => {
    expect(PROVIDER.accepts('z', false, '/fav zz later')).toBe(true);
  });

  it('does not take what the label provider does not', () => {
    expect(PROVIDER.accepts('a', false, '/home a')).toBe(false);
  });

  it('answers as the label provider does', () => {
    expect(PROVIDER.candidates('a', '/fav ').toSorted()).toStrictEqual(['a0', 'a1']);
    expect(PROVIDER.bare).toBe(true);
  });
});
