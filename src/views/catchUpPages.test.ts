/**
 * Tests for the paging of a catch-up (decision 21): where it stops, how it asks
 * for the next page, the five-page cap and what a failure brings.
 */
import { describe, expect, it } from 'vitest';

import { fetchSince, gapAction, newestId, type Since } from './catchUpPages';
import type { PageRequest } from '../api/page';
import type { PageCursor } from '../api/pagination';
import { err, ok } from '../lib/result';
import { appendSystem, EMPTY_BUFFER } from '../state/buffer';
import { addListens } from '../state/bufferListens';
import { addNotifications } from '../state/bufferNotifications';
import { addStatuses } from '../state/bufferPosts';
import { notification, status, TEST_DATE } from '../test/fixtures';
import { listen } from '../test/listens';

/** A list of string ids served as `pages`, then empty ones; the requests are recorded. */
function served(pages: readonly (readonly string[])[], next: PageCursor | null = null) {
  const asked: PageRequest[] = [];
  const since: Since<string> = {
    fetch: async (request) => {
      const items = pages[asked.length] ?? [];
      asked.push(request);
      return await Promise.resolve(ok({ items, links: { next, prev: null } }));
    },
    idOf: (item) => item,
    reached: (item) => item === '1',
    limit: 40,
  };
  return { asked, since };
}

describe(fetchSince, () => {
  it('stops on the first page that holds the item, keeping what is above it', async () => {
    const { asked, since } = served([['3', '2', '1', '0']]);

    await expect(fetchSince(since)).resolves.toStrictEqual(ok({ items: ['3', '2'], gap: false }));
    expect(asked).toStrictEqual([{ limit: 40 }]);
  });

  it('pages down with max_id until the item is met', async () => {
    const { asked, since } = served([['5', '4'], ['3', '2'], ['1']]);
    const caught = ok({ items: ['5', '4', '3', '2'], gap: false });

    await expect(fetchSince(since)).resolves.toStrictEqual(caught);
    expect(asked.map((one) => one.cursor)).toStrictEqual([
      undefined,
      { max_id: '4' },
      { max_id: '2' },
    ]);
  });

  it('follows the next link when the answer has one', async () => {
    const { asked, since } = served([['5'], ['1']], { max_id: 'link' });

    await fetchSince(since);

    expect(asked[1]?.cursor).toStrictEqual({ max_id: 'link' });
  });

  it('stops at an empty page without a gap', async () => {
    const { asked, since } = served([['5']]);

    await expect(fetchSince(since)).resolves.toStrictEqual(ok({ items: ['5'], gap: false }));
    expect(asked).toHaveLength(2);
  });

  it('reads five pages at most and says there is a gap', async () => {
    const { asked, since } = served([['9'], ['8'], ['7'], ['6'], ['5'], ['4']]);
    const caught = ok({ items: ['9', '8', '7', '6', '5'], gap: true });

    await expect(fetchSince(since)).resolves.toStrictEqual(caught);
    expect(asked).toHaveLength(5);
  });

  it('takes one page when there is nothing to reach', async () => {
    const { asked, since } = served([['9'], ['8']]);
    const caught = ok({ items: ['9'], gap: false });

    await expect(fetchSince({ ...since, reached: null })).resolves.toStrictEqual(caught);
    expect(asked).toHaveLength(1);
  });

  it('answers the failure and nothing else', async () => {
    const failure = err({ kind: 'http', status: 500, message: 'Boom' } as const);
    const { since } = served([]);
    const failing = { ...since, fetch: async () => await Promise.resolve(failure) };

    await expect(fetchSince(failing)).resolves.toStrictEqual(failure);
  });
});

describe(newestId, () => {
  it('names the newest post or notification, skipping client messages', () => {
    const line = { date: new Date(TEST_DATE), level: 'info', text: 'hi' } as const;
    const posts = addStatuses(EMPTY_BUFFER, [status('2'), status('1')], 'newer');
    const notified = addNotifications(EMPTY_BUFFER, [notification('7', null)], 'newer');

    expect(newestId(appendSystem(posts, line, 1).lines)).toBe('2');
    expect(newestId(notified.lines)).toBe('7');
    expect(newestId(appendSystem(EMPTY_BUFFER, line, 1).lines)).toBeNull();
  });

  it('names the newest listen', () => {
    const listens = addListens(EMPTY_BUFFER, [listen('9'), listen('8')], 'newer');

    expect(newestId(listens.lines)).toBe('9');
  });
});

describe(gapAction, () => {
  it('words the gap line, placed only when a moment is given', () => {
    const text = "Some posts between here and the newest weren't loaded.";

    expect(gapAction('w')).toMatchObject({ windowId: 'w', level: 'warn', text });
    expect(gapAction('w')).not.toHaveProperty('gapAt');
    expect(gapAction('w', 5)).toHaveProperty('gapAt', 5);
  });
});
