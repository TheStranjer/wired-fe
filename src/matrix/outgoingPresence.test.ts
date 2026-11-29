/**
 * Tests for the presence WiredFE sends: online while the page is visible and
 * used within five minutes, unavailable when hidden, idle or away, offline when
 * activity is not shared, and the per-account away flag.
 */
import { afterEach, describe, expect, it } from 'vitest';

import { IDLE_LIMIT_MS, isAway, outgoingPresence, setAway } from './outgoingPresence';

/** An activity with the given visibility and idle time. */
function activity(visible: boolean, idleMs: number): Parameters<typeof outgoingPresence>[2] {
  return { visible: () => visible, idleMs: () => idleMs };
}

describe(outgoingPresence, () => {
  it('is online while the page is visible and was used a moment ago', () => {
    expect(outgoingPresence(true, false, activity(true, 1000))).toBe('online');
  });

  it('is online while nothing watches the page yet', () => {
    expect(outgoingPresence(true, false, null)).toBe('online');
  });

  it('is unavailable when the page is hidden', () => {
    expect(outgoingPresence(true, false, activity(false, 0))).toBe('unavailable');
  });

  it('stays online just under five idle minutes and is unavailable from five', () => {
    expect(outgoingPresence(true, false, activity(true, IDLE_LIMIT_MS - 1))).toBe('online');
    expect(outgoingPresence(true, false, activity(true, IDLE_LIMIT_MS))).toBe('unavailable');
  });

  it('is unavailable while the reader is away, however active the page is', () => {
    expect(outgoingPresence(true, true, activity(true, 0))).toBe('unavailable');
  });

  it('is offline when activity is not shared, whatever else holds', () => {
    expect(outgoingPresence(false, false, activity(true, 0))).toBe('offline');
    expect(outgoingPresence(false, true, null)).toBe('offline');
  });
});

describe('the away flag', () => {
  afterEach(() => {
    setAway('a#1', false);
    setAway('a#2', false);
  });

  it('is set per account and cleared by /back', () => {
    setAway('a#1', true);

    expect(isAway('a#1')).toBe(true);
    expect(isAway('a#2')).toBe(false);

    setAway('a#1', false);

    expect(isAway('a#1')).toBe(false);
  });
});
