/**
 * Loads one Matrix file (or its thumbnail) for a view: the object URL once the
 * authenticated fetch is done, from the shared cache (./matrixMediaCache) so a
 * file shown twice is fetched once. The view holds a claim on the URL while it
 * is mounted and releases it on unmount, which is what revokes it once the
 * cache has let it go. No session, or a failed fetch, is `failed`.
 */
import { useEffect, useMemo, useState } from 'react';

import { matrixMediaCache, mediaKey, type MediaHandle } from './matrixMediaCache';
import { useMatrixMediaSession } from './MatrixMediaContext';
import { type MediaThumbnail, fetchMedia } from '../api/matrix/media';
import type { MatrixSession } from '../api/matrix/request';

/** Where a load stands: under way, done with a URL to show, or not possible. */
export type MediaState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly url: string }
  | { readonly kind: 'failed' };

const LOADING: MediaState = { kind: 'loading' };
const FAILED: MediaState = { kind: 'failed' };

/** What one load asks for, and the cache key that names it. */
type Load = {
  readonly key: string;
  readonly mxc: string;
  readonly thumbnail: MediaThumbnail | null;
};

/** Starts a load and reports its end to {@link settle}; the returned function cancels it and lets go of the URL. */
function start(
  session: MatrixSession,
  load: Load,
  settle: (state: MediaState) => void,
): () => void {
  let cancelled = false;
  let held: MediaHandle | null = null;
  const options = load.thumbnail === null ? {} : { thumbnail: load.thumbnail };
  void matrixMediaCache
    .acquire(load.key, async () => await fetchMedia(session, load.mxc, options))
    .then((result) => {
      if (!result.ok) {
        if (!cancelled) {
          settle(FAILED);
        }
        return;
      }
      if (cancelled) {
        result.value.release();
        return;
      }
      held = result.value;
      settle({ kind: 'ready', url: held.url });
    });
  return () => {
    cancelled = true;
    held?.release();
  };
}

/** The session in context, the same object for as long as its address and token are the same. */
function useStableSession(): MatrixSession | null {
  const session = useMatrixMediaSession();
  const baseUrl = session?.baseUrl;
  const token = session?.token;
  return useMemo(
    () => (baseUrl === undefined || token === undefined ? null : { baseUrl, token }),
    [baseUrl, token],
  );
}

/** The thumbnail spec, the same object for as long as its size and method are the same. */
function useStableThumbnail(thumbnail: MediaThumbnail | null): MediaThumbnail | null {
  const w = thumbnail?.w;
  const h = thumbnail?.h;
  const method = thumbnail?.method;
  return useMemo(
    () => (w === undefined || h === undefined || method === undefined ? null : { w, h, method }),
    [w, h, method],
  );
}

/** The state of loading `mxc` (as a thumbnail when one is given) through the session in context. */
export function useMatrixMedia(mxc: string, thumbnail: MediaThumbnail | null): MediaState {
  const session = useStableSession();
  const sized = useStableThumbnail(thumbnail);
  const key = session === null ? null : mediaKey(session.baseUrl, mxc, sized);
  const [settled, setSettled] = useState<{
    readonly key: string;
    readonly state: MediaState;
  } | null>(null);

  useEffect(() => {
    if (key === null || session === null) {
      return undefined;
    }
    return start(session, { key, mxc, thumbnail: sized }, (state) => {
      setSettled({ key, state });
    });
  }, [key, session, mxc, sized]);

  if (key === null) {
    return FAILED;
  }
  return settled?.key === key ? settled.state : LOADING;
}
