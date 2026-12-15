/**
 * Tests for the default timeline's pending flag (WFE-502): it starts clear,
 * the action sets and clears it, and asking for what it already is changes
 * nothing.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { appReducer } from './reducer';

describe('defaultTimelinePending', () => {
  it('starts clear', () => {
    expect(initialAppState().defaultTimelinePending).toBe(false);
  });

  it('is set, then cleared', () => {
    const set = appReducer(initialAppState(), { type: 'defaultTimelinePending', pending: true });
    const cleared = appReducer(set, { type: 'defaultTimelinePending', pending: false });

    expect(set.defaultTimelinePending).toBe(true);
    expect(cleared.defaultTimelinePending).toBe(false);
  });

  it('keeps the same state when the flag already is as asked', () => {
    const state = initialAppState();

    expect(appReducer(state, { type: 'defaultTimelinePending', pending: false })).toBe(state);
  });
});
