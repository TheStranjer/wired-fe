/**
 * Tests for the dwell tracker with plain numbers for time: what counts as
 * dwell, what an open reports, and what a drain takes and leaves.
 */
import { describe, expect, it } from 'vitest';

import {
  type ImpressionTracker,
  type OpenKind,
  createImpressionTracker,
} from './impressionTracker';

/** The entry of post {@link statusId} with nothing but {@link dwellMs}. */
function seen(statusId: string, dwellMs: number): object {
  return {
    statusId,
    dwellMs,
    openedThread: false,
    openedMedia: false,
    openedProfile: false,
    openedLink: false,
  };
}

/** A tracker that saw {@link ids}, attending, at each of {@link times}. */
function watched(ids: readonly string[], ...times: readonly number[]): ImpressionTracker {
  const tracker = createImpressionTracker();
  for (const now of times) {
    tracker.sample(ids, true, now);
  }
  return tracker;
}

describe(createImpressionTracker, () => {
  it('adds up the time between samples', () => {
    const tracker = watched(['a'], 1000, 1400, 1600);

    expect(tracker.drain()).toStrictEqual([seen('a', 600)]);
  });

  it('keeps a post under 500 ms until it reaches it', () => {
    const tracker = watched(['a'], 0, 400);

    expect(tracker.drain()).toStrictEqual([]);

    tracker.sample(['a'], true, 500);

    expect(tracker.drain()).toStrictEqual([seen('a', 500)]);
  });

  it('adds nothing on either side of a sample nobody attended', () => {
    const tracker = watched(['a'], 0);
    tracker.sample(['a'], false, 1000);
    tracker.sample(['a'], true, 2000);

    expect(tracker.drain()).toStrictEqual([]);

    tracker.sample(['a'], true, 2600);

    expect(tracker.drain()).toStrictEqual([seen('a', 600)]);
  });

  it('adds nothing to a post visible in only one of two samples', () => {
    const tracker = watched(['gone', 'stays'], 0);
    tracker.sample(['stays', 'new'], true, 1000);

    expect(tracker.drain()).toStrictEqual([seen('stays', 1000)]);
  });

  it('counts a post listed twice once', () => {
    const tracker = watched(['a', 'a'], 0, 600);

    expect(tracker.drain()).toStrictEqual([seen('a', 600)]);
  });

  it.each([
    ['a 10 s gap as 2 s', [0, 10_000], 2000],
    ['a clock that went back as nothing', [5000, 0, 600], 600],
  ])('counts %s', (_name, times, dwellMs) => {
    const tracker = watched(['a'], ...times);

    expect(tracker.drain()).toStrictEqual([seen('a', dwellMs)]);
  });

  it('caps the total at an hour', () => {
    const times = Array.from({ length: 1802 }, (_, index) => index * 2000);
    const tracker = watched(['a'], ...times);

    expect(tracker.drain()).toStrictEqual([seen('a', 3_600_000)]);
  });
});

describe('opening from a post', () => {
  it.each<[OpenKind, string]>([
    ['thread', 'openedThread'],
    ['media', 'openedMedia'],
    ['profile', 'openedProfile'],
    ['link', 'openedLink'],
  ])('reports a %s open with no dwell as %s', (kind, flag) => {
    const tracker = createImpressionTracker();
    tracker.opened('a', kind);

    expect(tracker.drain()).toStrictEqual([{ ...seen('a', 0), [flag]: true }]);
  });

  it('keeps the dwell and the flags the post already has', () => {
    const tracker = watched(['a'], 0, 300);
    tracker.opened('a', 'media');
    tracker.opened('a', 'link');

    expect(tracker.drain()).toStrictEqual([
      { ...seen('a', 300), openedMedia: true, openedLink: true },
    ]);
  });
});

describe('draining', () => {
  it('takes at most 200 at a time, oldest seen first', () => {
    const ids = Array.from({ length: 250 }, (_, index) => `s${String(index)}`);
    const tracker = watched(ids, 0, 1000);

    expect(tracker.drain().map((item) => item.statusId)).toStrictEqual(ids.slice(0, 200));

    expect(tracker.drain().map((item) => item.statusId)).toStrictEqual(ids.slice(200));

    expect(tracker.drain()).toStrictEqual([]);
  });

  it('starts a new entry for a drained post seen again', () => {
    const tracker = watched(['a'], 0, 1000);
    tracker.opened('a', 'thread');
    tracker.drain();

    expect(tracker.drain()).toStrictEqual([]);

    tracker.sample(['a'], true, 1700);

    expect(tracker.drain()).toStrictEqual([seen('a', 700)]);
  });
});
