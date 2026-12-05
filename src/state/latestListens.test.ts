/** Tests for the latest-listen cache (WFE-444, decision 23). */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { createLatestListens, type ListenAsk, type ListenDeps } from './latestListens';
import type { ApiError } from '../api/errors';
import type { Page } from '../api/page';
import type { Scrobble } from '../api/schemas/scrobble';
import type { ApiSession } from '../api/session';
import { err, ok, type Result } from '../lib/result';
import { listen } from '../test/listens';

type Answer = Result<Page<Scrobble>, ApiError>;

const SESSION: ApiSession = { origin: 'https://wired.example', token: 'token' };
const SONG = listen('1');
const FAILED: ApiError = { kind: 'http', status: 500, message: 'boom' };

function found(...items: Scrobble[]): Answer {
  return ok({ items, links: { next: null, prev: null } });
}

/** A cache whose fetch answers {@link answer} at once. */
function setup(answer: () => Answer = () => found(SONG)) {
  const fetch: Mock<ListenDeps['fetch']> = vi.fn(async () => await Promise.resolve(answer()));
  const cache = createLatestListens({ now: () => Date.now(), fetch });
  return { fetch, cache };
}

/** A cache whose fetches wait until released, oldest first. */
function held() {
  const waiting: ((answer: Answer) => void)[] = [];
  const fetch: Mock<ListenDeps['fetch']> = vi.fn(
    async () =>
      await new Promise<Answer>((resolve) => {
        waiting.push(resolve);
      }),
  );
  const cache = createLatestListens({ now: () => Date.now(), fetch });
  const release = async (answer: Answer = found()): Promise<void> => {
    waiting.shift()?.(answer);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { fetch, cache, release };
}

function wish(authorId: string, extras: Partial<ListenAsk> = {}): ListenAsk {
  return { session: SESSION, authorId, allowed: () => true, onFailure: () => false, ...extras };
}

/** Ask, then let the answer arrive. */
async function asked(cache: ReturnType<typeof setup>['cache'], ask = wish('a')): Promise<void> {
  cache.ask(ask);
  await vi.advanceTimersByTimeAsync(0);
}

describe('the latest-listen cache', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps a found listen for 60 s and asks again after', async () => {
    const { fetch, cache } = setup();
    await asked(cache);

    expect(cache.peek(SESSION, 'a')).toBe(SONG);

    vi.advanceTimersByTime(59_999);
    await asked(cache);

    expect(fetch).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    await asked(cache);

    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('keeps an empty answer for 10 min', async () => {
    const { fetch, cache } = setup(() => found());
    await asked(cache);
    vi.advanceTimersByTime(599_999);
    await asked(cache);

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(cache.peek(SESSION, 'a')).toBeNull();

    vi.advanceTimersByTime(1);
    await asked(cache);

    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('backs a failed author off for 5 min, keeping what it knew', async () => {
    let answer = found(SONG);
    const { fetch, cache } = setup(() => answer);
    await asked(cache);
    answer = err(FAILED);
    vi.advanceTimersByTime(60_000);
    await asked(cache);
    vi.advanceTimersByTime(299_999);
    await asked(cache);

    expect(fetch).toHaveBeenCalledTimes(2);
    expect(cache.peek(SESSION, 'a')).toBe(SONG);

    vi.advanceTimersByTime(1);
    await asked(cache);

    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('knows nothing of an author whose first request failed', async () => {
    const { cache } = setup(() => err(FAILED));
    await asked(cache);

    expect(cache.peek(SESSION, 'a')).toBeNull();
  });

  it('keys by the viewer session as well as the author', async () => {
    const { fetch, cache } = setup();
    const other: ApiSession = { origin: SESSION.origin, token: null };
    await asked(cache);

    expect(cache.peek(other, 'a')).toBeNull();

    await asked(cache, wish('a', { session: other }));

    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('has at most 4 requests in flight, queueing the rest and coalescing', async () => {
    const { fetch, cache, release } = held();
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'a', 'f']) {
      cache.ask(wish(id));
    }

    expect(fetch).toHaveBeenCalledTimes(4);

    await release();

    expect(fetch).toHaveBeenCalledTimes(5);

    await release();
    await release();

    expect(fetch.mock.calls.map(([, id]) => id)).toStrictEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });

  it('drops a queued request that is no longer allowed, and lets it be asked again', async () => {
    const { fetch, cache, release } = held();
    for (const id of ['a', 'b', 'c', 'd']) {
      cache.ask(wish(id));
    }
    cache.ask(wish('e', { allowed: () => false }));
    await release();

    expect(fetch).toHaveBeenCalledTimes(4);

    cache.ask(wish('e'));

    expect(fetch).toHaveBeenCalledTimes(5);
  });

  it('never asks again for a session found to have no listens', async () => {
    const { fetch, cache, release } = held();
    const dropped = { onFailure: () => true };
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      cache.ask(wish(id, dropped));
    }
    await release(err({ kind: 'http', status: 404, message: 'gone' }));
    cache.ask(wish('z'));

    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it('tells subscribers of every answer until they leave', async () => {
    const { cache } = setup();
    const listener = vi.fn<() => void>();
    const leave = cache.subscribe(listener);
    await asked(cache);
    leave();
    await asked(cache, wish('b'));

    expect(listener).toHaveBeenCalledTimes(1);
  });
});
