/**
 * An in-memory LRU of object URLs for Matrix media. Authenticated media comes
 * as bytes (`fetchMedia`), so each file is fetched once per key, turned into a
 * blob URL and shared by every view that shows it. A {@link MediaHandle} is one
 * view's claim on a URL: an entry pushed out of the cache is revoked as soon as
 * nobody holds a handle on it, and a URL still in view is revoked when its last
 * handle is released. A failed fetch is never cached, so the next view retries;
 * a failure is an {@link MediaFailure}: the request failed, or an encrypted
 * file did not verify.
 */
import type { MediaThumbnail } from '../api/matrix/media';
import { type Result, err, ok } from '../lib/result';
import type { MediaFailure } from '../matrix/mediaDecrypt';

/** The cache key of a file as one homeserver serves it: a thumbnail is a different file. */
export function mediaKey(baseUrl: string, mxc: string, thumbnail: MediaThumbnail | null): string {
  const size =
    thumbnail === null
      ? 'full'
      : `${String(thumbnail.w)}x${String(thumbnail.h)}${thumbnail.method}`;
  return `${baseUrl} ${mxc} ${size}`;
}

/**
 * The cache key of the decrypted file of an encrypted attachment (WFE-395):
 * the mxc names ciphertext, so the plain file is cached apart from what a
 * plain fetch of the same address would make.
 */
export function decryptedKey(baseUrl: string, mxc: string): string {
  return `${baseUrl} ${mxc} decrypted`;
}

/** One view's claim on a cached URL; release it when the view goes away. */
export type MediaHandle = {
  readonly url: string;
  readonly release: () => void;
};

/** What a fetch of one file produces. */
type Fetch = () => Promise<Result<Blob, MediaFailure>>;

/** A cached file: who holds its URL and whether the cache still lists it. */
type Entry = {
  /** One more view holds the URL. */
  readonly hold: () => void;
  /** The handle of one claim on the URL, to release when that view lets go. */
  readonly handle: () => MediaHandle;
  /** The cache no longer lists the file; its URL goes once nobody holds it. */
  readonly delist: () => void;
};

/** A fetch in flight, with how many views are waiting on it. */
type Pending = {
  waiters: number;
  readonly done: Promise<Result<Entry, MediaFailure>>;
};

/** What a cache needs from the platform: how many files to keep, and how URLs are made and revoked. */
export type MediaCacheOptions = {
  readonly capacity: number;
  readonly createUrl: (blob: Blob) => string;
  readonly revokeUrl: (url: string) => void;
};

/** The cache's two operations. */
export type MediaCache = {
  /** The handle for `key`: a cached URL at once, else after `load` has fetched the blob. */
  readonly acquire: (key: string, load: Fetch) => Promise<Result<MediaHandle, MediaFailure>>;
  /** How many files the cache lists. */
  readonly size: () => number;
};

/** The listed files (oldest first), the fetches in flight and the platform. */
type State = {
  readonly options: MediaCacheOptions;
  readonly entries: Map<string, Entry>;
  readonly pending: Map<string, Pending>;
};

/** A fetched file and the number of views already waiting for it. */
type Fetched = { readonly blob: Blob; readonly users: number };

/** A listed entry for `fetched`; its URL is revoked once it is delisted and nobody holds it. */
function makeEntry(options: MediaCacheOptions, fetched: Fetched): Entry {
  const url = options.createUrl(fetched.blob);
  let users = fetched.users;
  let listed = true;
  const dispose = (): void => {
    if (users === 0 && !listed) {
      options.revokeUrl(url);
    }
  };
  return {
    hold: () => {
      users += 1;
    },
    handle: () => ({
      url,
      release: () => {
        users -= 1;
        dispose();
      },
    }),
    delist: () => {
      listed = false;
      dispose();
    },
  };
}

/** Drops the least recently used entries until the cache fits. */
function evict(state: State): void {
  for (const [key, entry] of state.entries) {
    if (state.entries.size <= state.options.capacity) {
      return;
    }
    state.entries.delete(key);
    entry.delist();
  }
}

/** Lists a fetched file under `key`. */
function insert(state: State, key: string, fetched: Fetched): Entry {
  const entry = makeEntry(state.options, fetched);
  state.entries.set(key, entry);
  evict(state);
  return entry;
}

/** The fetch of `key`, started once however many views ask for it. */
function fetching(state: State, key: string, load: Fetch): Pending {
  const existing = state.pending.get(key);
  if (existing !== undefined) {
    existing.waiters += 1;
    return existing;
  }
  const started: Pending = {
    waiters: 1,
    done: load().then((loaded) => {
      state.pending.delete(key);
      return loaded.ok
        ? ok(insert(state, key, { blob: loaded.value, users: started.waiters }))
        : loaded;
    }),
  };
  state.pending.set(key, started);
  return started;
}

/** The handle on `key`: the listed file at once, else once the fetch has finished. */
async function acquire(
  state: State,
  key: string,
  load: Fetch,
): Promise<Result<MediaHandle, MediaFailure>> {
  const hit = state.entries.get(key);
  if (hit !== undefined) {
    state.entries.delete(key);
    state.entries.set(key, hit);
    hit.hold();
    return ok(hit.handle());
  }
  const done = await fetching(state, key, load).done;
  return done.ok ? ok(done.value.handle()) : err(done.error);
}

/** Makes a cache that keeps at most {@link MediaCacheOptions.capacity} files. */
export function createMediaCache(options: MediaCacheOptions): MediaCache {
  const state: State = { options, entries: new Map(), pending: new Map() };
  return {
    acquire: async (key, load) => await acquire(state, key, load),
    size: () => state.entries.size,
  };
}

/** How many files the app-wide cache keeps: avatars and thumbnails are small, a screenful is a few dozen. */
const CAPACITY = 64;

/** The cache every Matrix view shares, over the browser's object URLs. */
export const matrixMediaCache: MediaCache = createMediaCache({
  capacity: CAPACITY,
  createUrl: (blob) => URL.createObjectURL(blob),
  revokeUrl: (url) => {
    URL.revokeObjectURL(url);
  },
});
