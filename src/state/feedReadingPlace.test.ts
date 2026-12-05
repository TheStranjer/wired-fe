/**
 * Tests for the pure decisions of a feed's reading place (decision 22): the
 * sources that carry one, what the entries in view move, and where a restore
 * goes.
 */
import { describe, expect, it } from 'vitest';

import { type Buffer, EMPTY_BUFFER } from './buffer';
import { mergeFeed } from './bufferFeed';
import { type FeedCursorState, type FeedItem, notificationItem } from './feedItem';
import { sourceKey } from './feedMerge';
import {
  feedEntryMark,
  feedRestoreStep,
  feedTargets,
  seenPlaces,
  type Wanted,
  wantedFeed,
  wantedSource,
} from './feedReadingPlace';
import type { FeedSourceRef } from './feeds';
import type { PlaceTarget } from './readingPlace';
import { A_HOME, A_MENTIONS, B_HOME, C_LOCAL, minute, post } from '../test/feedItems';
import { A_ACCOUNT, feedState } from '../test/feedWindow';
import { notification, status, TEST_DATE } from '../test/fixtures';

const A: PlaceTarget = { accountKey: A_HOME.accountKey, timeline: 'home' };
const B: PlaceTarget = { accountKey: B_HOME.accountKey, timeline: 'home' };
const MESSAGE = {
  kind: 'system',
  key: 'sys:1',
  date: new Date(TEST_DATE),
  level: 'info',
  text: 'hi',
} as const;
const A_NOTIFS: FeedSourceRef = { accountKey: A_HOME.accountKey, source: 'notifications' };

/** A feed buffer of `items`, the sources of `open` having older pages. */
function buffer(
  items: readonly FeedItem[],
  open: readonly FeedSourceRef[] = [],
  exhausted = open.length === 0,
): Buffer {
  const refs = [...items.map((item) => item.source), ...open];
  const cursors: FeedCursorState = Object.fromEntries(
    refs.map((ref) => {
      const more = open.includes(ref);
      return [sourceKey(ref), { cursor: null, exhausted: !more }] as const;
    }),
  );
  return { ...mergeFeed(EMPTY_BUFFER, items, cursors), exhausted };
}

/** Oldest first: 21 (B), 10 (A), 23 (B), 12 (A). */
const TWO_HOMES = [
  post('12', 4, A_HOME),
  post('23', 3, B_HOME),
  post('10', 2, A_HOME),
  post('21', 1, B_HOME),
];

/** The step towards `wanted` after `pages` pages, drawn as cards. */
function step(held: Buffer, wanted: readonly Wanted[], pages = 1) {
  return feedRestoreStep(held, wanted, { pages, cards: true });
}

describe(feedTargets, () => {
  it('takes the home and notifications of signed-in accounts only', () => {
    const { key } = A_ACCOUNT;
    const targets = feedTargets(feedState([]), [
      { accountKey: key, source: 'home' },
      { accountKey: key, source: 'local' },
      { accountKey: key, source: 'notifications' },
      { accountKey: 'https://gone.example#9', source: 'home' },
    ]);

    expect(targets).toStrictEqual([
      { accountKey: key, timeline: 'home' },
      { accountKey: key, timeline: 'notifications' },
    ]);
  });
});

describe(feedEntryMark, () => {
  it('marks a line by its key, and a client message not at all', () => {
    const lines = [...buffer([post('1', 1, A_HOME)]).lines, MESSAGE];

    expect(lines.map(feedEntryMark)).toStrictEqual(['post:1', null]);
  });
});

describe(seenPlaces, () => {
  it('moves each account to the bottom-most entry of its own', () => {
    const seen = seenPlaces(buffer(TWO_HOMES), [A, B], ['post:21', 'post:10', 'post:23']);

    expect(seen.sources).toStrictEqual([
      { target: A, id: '10' },
      { target: B, id: '23' },
    ]);
    expect(seen.feed).toStrictEqual({
      id: '23',
      accountKey: B_HOME.accountKey,
      source: 'home',
      at: Date.parse(minute(3)),
    });
  });

  it('passes over a client message among the lines', () => {
    const held = buffer(TWO_HOMES);
    const noted = { ...held, lines: [...held.lines, MESSAGE] };

    expect(seenPlaces(noted, [A], ['post:12', MESSAGE.key]).feed?.id).toBe('12');
  });

  it('leaves a source with nothing in view, and the feed when nothing is', () => {
    const held = buffer(TWO_HOMES);

    expect(seenPlaces(held, [A, B], ['post:10']).sources).toStrictEqual([{ target: A, id: '10' }]);
    expect(seenPlaces(held, [A, B], [])).toStrictEqual({ sources: [], feed: null });
  });
});

describe(feedRestoreStep, () => {
  it('goes to the oldest of the places', () => {
    const wanted = [wantedSource(A, '12'), wantedSource(B, '23')];

    expect(step(buffer(TWO_HOMES), wanted)).toStrictEqual({ kind: 'found', id: 'post:23' });
  });

  it('takes the newest older entry of the source for one that is not listed', () => {
    const own = { id: '99', accountKey: A_HOME.accountKey, source: 'home', at: 0 };
    const byTime = [wantedFeed({ ...own, at: Date.parse(minute(3)) })].filter(
      (one) => one !== null,
    );
    const found = { kind: 'found', id: 'post:10' };

    expect(step(buffer(TWO_HOMES), [wantedSource(A, '11')])).toStrictEqual(found);
    expect(step(buffer(TWO_HOMES), byTime)).toStrictEqual(found);
  });

  it('asks for older pages up to the fifth, then gives up', () => {
    const held = buffer(TWO_HOMES, [A_HOME]);
    const wanted = [wantedSource(A, '1'), wantedSource(B, '23')];

    expect(step(held, wanted, 4)).toStrictEqual({ kind: 'older' });
    expect(step(held, wanted, 5)).toStrictEqual({ kind: 'giveUp' });
  });

  it('gives up with no older page left, or none that can be asked for', () => {
    const wanted = [wantedSource(A, '1')];
    const unpageable = buffer(TWO_HOMES, [C_LOCAL], false);

    expect(step(buffer(TWO_HOMES), wanted)).toStrictEqual({ kind: 'giveUp' });
    expect(step(unpageable, wanted)).toStrictEqual({ kind: 'giveUp' });
  });

  it('passes over a place whose source brought nothing and never will', () => {
    const gone = wantedSource({ accountKey: C_LOCAL.accountKey, timeline: 'home' }, '5');

    expect(step(buffer(TWO_HOMES), [gone, wantedSource(A, '12')])).toStrictEqual({
      kind: 'found',
      id: 'post:12',
    });
    expect(step(buffer(TWO_HOMES), [gone])).toStrictEqual({ kind: 'stay' });
  });

  it('stays with nothing listed', () => {
    expect(step(buffer([], [A_HOME]), [wantedSource(A, '1')])).toStrictEqual({ kind: 'stay' });
    expect(step(EMPTY_BUFFER, [wantedSource(A, '1')])).toStrictEqual({ kind: 'stay' });
  });

  it('knows no place for a source that is none', () => {
    const own = { id: '1', accountKey: A_MENTIONS.accountKey, source: 'elsewhere', at: 0 };

    expect(wantedFeed(own)).toBeNull();
  });
});

/** A favourite of post 5, `minutes` past noon. */
function favourite(id: string, minutes: number): FeedItem {
  const one = notification(id, status('5'));
  return notificationItem({ ...one, kind: 'favourite', created_at: minute(minutes) }, A_NOTIFS);
}

describe('restoring to a notification folded into a group', () => {
  const notifs: PlaceTarget = { accountKey: A_HOME.accountKey, timeline: 'notifications' };
  const folded = [wantedSource(notifs, '2')];
  const key = (id: string): string => `notif:${A_HOME.accountKey}:${id}`;

  it('goes to the newest drawn entry older than it', () => {
    const held = buffer([favourite('3', 3), favourite('2', 2), post('1', 1, B_HOME)]);

    expect(step(held, folded)).toStrictEqual({ kind: 'found', id: 'post:1' });
    expect(feedRestoreStep(held, folded, { pages: 1, cards: false })).toStrictEqual({
      kind: 'found',
      id: key('2'),
    });
  });

  it('keeps its own mark with nothing older drawn', () => {
    const held = buffer([favourite('3', 3), favourite('2', 2)]);

    expect(step(held, folded)).toStrictEqual({ kind: 'found', id: key('2') });
  });
});
