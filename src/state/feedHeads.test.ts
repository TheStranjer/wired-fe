/**
 * Tests for the per-source heads of a feed and the gap lines it keeps in place
 * (decision 21).
 */
import { describe, expect, it } from 'vitest';

import { appendSystem, EMPTY_BUFFER, type Buffer } from './buffer';
import { deleteStatus, mergeFeed } from './bufferFeed';
import { headOf, withHeads, withoutHead } from './feedHeads';
import { notificationItem } from './feedItem';
import { A_HOME, B_HOME, minute, post } from '../test/feedItems';
import { notification, TEST_DATE } from '../test/fixtures';

const A_KEY = `${A_HOME.accountKey}|home`;

/** The scrollback as short words. */
function words(buffer: Buffer): readonly string[] {
  return buffer.lines.map((line) => (line.kind === 'system' ? line.text : line.key));
}

/** A client message, a gap line when {@link gapAt} is given. */
function message(buffer: Buffer, seq: number, gapAt?: number): Buffer {
  const line = { date: new Date(TEST_DATE), level: 'info', text: `m${String(seq)}` } as const;
  return appendSystem(buffer, gapAt === undefined ? line : { ...line, gapAt }, seq);
}

describe(withHeads, () => {
  it('keeps the newest item of each source', () => {
    const heads = withHeads({}, [post('2', 2, A_HOME), post('1', 1, A_HOME), post('9', 9, B_HOME)]);

    expect(heads[A_KEY]?.id).toBe('2');
    expect(withHeads(heads, [post('1', 1, A_HOME)])).toBe(heads);
  });

  it('drops a head that is named, and only then changes', () => {
    const heads = withHeads({}, [post('2', 2, A_HOME)]);

    expect(withoutHead(heads, '2')).toStrictEqual({});
    expect(withoutHead(heads, '7')).toBe(heads);
  });
});

describe(headOf, () => {
  it('falls back to the newest item of the source, else nothing', () => {
    const data = { items: [post('2', 2, A_HOME)], cursors: {} };

    expect(headOf(data, A_HOME)?.id).toBe('2');
    expect(headOf(data, B_HOME)).toBeNull();
    expect(headOf({ ...data, heads: { [A_KEY]: { id: '5', time: 5 } } }, A_HOME)?.id).toBe('5');
  });
});

describe('a feed buffer', () => {
  it('forgets the head of a deleted post, even one the items hold no copy of', () => {
    const loaded = mergeFeed(EMPTY_BUFFER, [post('1', 1, A_HOME), post('2', 2, A_HOME)], {});
    const deleted = deleteStatus(loaded, '2');
    const { feed } = loaded;
    const absorbed: Buffer = {
      ...loaded,
      feed: { items: [], cursors: {}, heads: feed?.heads ?? {} },
    };

    expect(deleted.feed?.heads).toStrictEqual({});
    expect(deleteStatus(absorbed, '2').feed?.heads).toStrictEqual({});
    expect(deleteStatus(loaded, '404')).toBe(loaded);
  });

  it('removes a deleted post from a feed that kept no heads', () => {
    const bare: Buffer = {
      ...EMPTY_BUFFER,
      feed: { items: [post('1', 1, A_HOME)], cursors: {} },
    };

    expect(deleteStatus(bare, '1').feed?.items).toStrictEqual([]);
    expect(deleteStatus(bare, '404')).toBe(bare);
  });

  it('keeps a gap line before the newer block and other messages below', () => {
    const old = mergeFeed(EMPTY_BUFFER, [post('1', 1, A_HOME)], {});
    const gap = Date.parse(minute(5));
    const marked = message(message(old, 1), 2, gap);
    const merged = mergeFeed(
      marked,
      [post('5', 5, A_HOME), notificationItem(notification('n', null), B_HOME)],
      {},
    );
    const again = mergeFeed(merged, [post('3', 3, B_HOME)], {});

    expect(words(again).slice(0, 3)).toStrictEqual(['post:1', 'post:3', 'm2']);
    expect(words(again).at(-1)).toBe('m1');
  });

  it('puts gap lines newer than every item below them, in the order they came', () => {
    const later = Date.parse('2027-01-01T00:00:00.000Z');
    const marked = message(message(EMPTY_BUFFER, 1, later), 2, later);
    const items = [post('1', 1, A_HOME), notificationItem(notification('n', null), B_HOME)];
    const merged = words(mergeFeed(marked, items, {}));

    expect(merged.slice(-2)).toStrictEqual(['m1', 'm2']);
    expect(merged).toHaveLength(4);
  });
});
