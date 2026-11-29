/**
 * Tests for the Matrix media cache: one fetch per key, hits that share a URL,
 * eviction order, and when object URLs are revoked.
 */
import { describe, expect, it } from 'vitest';

import {
  type MediaCache,
  type MediaHandle,
  createMediaCache,
  matrixMediaCache,
  mediaKey,
} from './matrixMediaCache';
import type { ApiError } from '../api/errors';
import { type Result, err, ok } from '../lib/result';
import { stubObjectUrls } from '../test/matrixMedia';

/** A cache of `capacity` files over counting URL functions. */
function setup(capacity: number): {
  readonly cache: MediaCache;
  readonly revoked: string[];
  readonly loader: (name: string) => () => Promise<Result<Blob, ApiError>>;
  readonly loads: string[];
} {
  const revoked: string[] = [];
  const loads: string[] = [];
  let made = 0;
  const cache = createMediaCache({
    capacity,
    createUrl: () => {
      made += 1;
      return `blob:${String(made)}`;
    },
    revokeUrl: (url) => {
      revoked.push(url);
    },
  });
  const loader = (name: string) => async () => {
    loads.push(name);
    return await Promise.resolve(ok(new Blob([name])));
  };
  return { cache, revoked, loader, loads };
}

/** The handle of a successful acquire; a failure throws. */
async function take(
  cache: MediaCache,
  key: string,
  load: () => Promise<Result<Blob, ApiError>>,
): Promise<MediaHandle> {
  const result = await cache.acquire(key, load);
  if (!result.ok) {
    throw new Error('expected a handle');
  }
  return result.value;
}

describe(createMediaCache, () => {
  it('fetches once per key and shares the URL on a hit', async () => {
    const { cache, loader, loads } = setup(4);

    const first = await take(cache, 'a', loader('a'));
    const second = await take(cache, 'a', loader('a'));

    expect(second.url).toBe(first.url);
    expect(loads).toStrictEqual(['a']);
    expect(cache.size()).toBe(1);
  });

  it('shares one fetch between views that ask while it is in flight', async () => {
    const { cache, loader, loads, revoked } = setup(4);

    const [one, two] = await Promise.all([
      take(cache, 'a', loader('a')),
      take(cache, 'a', loader('a')),
    ]);
    one.release();
    two.release();

    expect(loads).toStrictEqual(['a']);
    expect([one.url, two.url]).toStrictEqual(['blob:1', 'blob:1']);
    expect(revoked).toStrictEqual([]);
  });

  it('evicts the least recently used file and revokes it when nobody holds it', async () => {
    const { cache, loader, revoked } = setup(2);
    const a = await take(cache, 'a', loader('a'));
    const b = await take(cache, 'b', loader('b'));
    a.release();
    b.release();

    await take(cache, 'a', loader('a'));
    await take(cache, 'c', loader('c'));

    expect(revoked).toStrictEqual(['blob:2']);
    expect(cache.size()).toBe(2);
  });

  it('keeps an evicted URL alive until its last holder lets go', async () => {
    const { cache, loader, revoked } = setup(1);
    const a = await take(cache, 'a', loader('a'));
    await take(cache, 'b', loader('b'));

    expect(revoked).toStrictEqual([]);

    a.release();

    expect(revoked).toStrictEqual(['blob:1']);
  });

  it('does not revoke a URL a second holder still has', async () => {
    const { cache, loader, revoked } = setup(1);
    const first = await take(cache, 'a', loader('a'));
    const second = await take(cache, 'a', loader('a'));
    await take(cache, 'b', loader('b'));
    first.release();

    expect(revoked).toStrictEqual([]);

    second.release();

    expect(revoked).toStrictEqual(['blob:1']);
  });

  it('keeps a released file cached for the next view', async () => {
    const { cache, loader, loads, revoked } = setup(4);
    const a = await take(cache, 'a', loader('a'));
    a.release();

    await take(cache, 'a', loader('a'));

    expect(loads).toStrictEqual(['a']);
    expect(revoked).toStrictEqual([]);
  });

  it('reports a failed fetch and does not cache it', async () => {
    const { cache, loader, loads } = setup(4);
    const failure: ApiError = { kind: 'network', message: 'down' };

    const failed = await cache.acquire('a', async () => await Promise.resolve(err(failure)));
    const retried = await cache.acquire('a', loader('a'));

    expect(failed).toStrictEqual({ ok: false, error: failure });
    expect(retried.ok).toBe(true);
    expect(loads).toStrictEqual(['a']);
  });
});

describe('the shared Matrix media cache', () => {
  it('makes browser object URLs and revokes the one pushed out', async () => {
    const { create, revoke } = stubObjectUrls();

    const load = async (): Promise<Result<Blob, ApiError>> =>
      await Promise.resolve(ok(new Blob(['x'])));
    const keys = Array.from({ length: 65 }, (_, index) => `singleton-${String(index)}`);

    const handles = await Promise.all(
      keys.map(async (key) => await take(matrixMediaCache, key, load)),
    );
    for (const handle of handles) {
      handle.release();
    }

    expect(create).toHaveBeenCalledTimes(65);
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:media-1');
  });
});

describe(mediaKey, () => {
  it('tells a file from its thumbnails, and one homeserver from another', () => {
    const full = mediaKey('https://a.example', 'mxc://a.example/x', null);
    const small = mediaKey('https://a.example', 'mxc://a.example/x', {
      w: 32,
      h: 32,
      method: 'crop',
    });
    const scaled = mediaKey('https://a.example', 'mxc://a.example/x', {
      w: 32,
      h: 32,
      method: 'scale',
    });
    const other = mediaKey('https://b.example', 'mxc://a.example/x', null);

    expect(new Set([full, small, scaled, other]).size).toBe(4);
  });
});
