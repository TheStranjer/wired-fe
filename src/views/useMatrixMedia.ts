/**
 * Loads one Matrix file (or its thumbnail) for a view: the object URL once the
 * authenticated fetch is done, from the shared cache (./matrixMediaCache) so a
 * file shown twice is fetched once. The view holds a claim on the URL while it
 * is mounted and releases it on unmount, which is what revokes it once the
 * cache has let it go. No session, or a failed fetch, is `failed`. An
 * encrypted attachment (WFE-395) comes with its {@link EncryptedSource}: its
 * ciphertext is fetched, verified and decrypted (../matrix/mediaDecrypt) and
 * the URL is of the plain file; one that does not verify is `unverified`.
 */
import { useEffect, useMemo, useRef, useState } from 'react';

import { decryptedKey, matrixMediaCache, mediaKey, type MediaHandle } from './matrixMediaCache';
import { useMatrixMediaSession } from './MatrixMediaContext';
import { type MediaThumbnail, fetchMedia } from '../api/matrix/media';
import type { MatrixSession } from '../api/matrix/request';
import { type EncryptedSource, fetchDecrypted } from '../matrix/mediaDecrypt';

/** Where a load stands: under way, done with a URL to show, not possible, or an encrypted file that did not verify. */
export type MediaState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly url: string }
  | { readonly kind: 'failed' }
  | { readonly kind: 'unverified' };

const LOADING: MediaState = { kind: 'loading' };
const FAILED: MediaState = { kind: 'failed' };
const UNVERIFIED: MediaState = { kind: 'unverified' };

/** What one load asks for, and the cache key that names it. */
type Load = {
  readonly key: string;
  readonly mxc: string;
  readonly thumbnail: MediaThumbnail | null;
  /** The key of an encrypted file; null for a plain one. */
  readonly source: EncryptedSource | null;
};

/** What the cache calls to get the bytes of {@link load}: a plain download, or a verified decryption. */
function fetcherOf(session: MatrixSession, load: Load): () => ReturnType<typeof fetchDecrypted> {
  const { source } = load;
  if (source !== null) {
    return async () => await fetchDecrypted(session, source);
  }
  const options = load.thumbnail === null ? {} : { thumbnail: load.thumbnail };
  return async () => await fetchMedia(session, load.mxc, options);
}

/** Starts a load and reports its end to {@link settle}; the returned function cancels it and lets go of the URL. */
function start(
  session: MatrixSession,
  load: Load,
  settle: (state: MediaState) => void,
): () => void {
  let cancelled = false;
  let held: MediaHandle | null = null;
  void matrixMediaCache.acquire(load.key, fetcherOf(session, load)).then((result) => {
    if (!result.ok) {
      if (!cancelled) {
        settle(result.error.kind === 'unverified' ? UNVERIFIED : FAILED);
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

/** How a file is asked for: the thumbnail spec of a plain one, or that it is decrypted. */
type How = { readonly sized: MediaThumbnail | null; readonly decrypted: boolean };

/** The cache key of a load: the plain file or thumbnail, or the decrypted file of an encrypted one; null with no session. */
function keyOf(session: MatrixSession | null, mxc: string, how: How): string | null {
  if (session === null) {
    return null;
  }
  return how.decrypted
    ? decryptedKey(session.baseUrl, mxc)
    : mediaKey(session.baseUrl, mxc, how.sized);
}

/**
 * The state of loading `mxc` (as a thumbnail when one is given) through the
 * session in context. With a {@link EncryptedSource} the file is decrypted
 * and no server thumbnail is asked for, since the server holds ciphertext.
 */
export function useMatrixMedia(
  mxc: string,
  thumbnail: MediaThumbnail | null,
  source: EncryptedSource | null = null,
): MediaState {
  const session = useStableSession();
  const sized = useStableThumbnail(source === null ? thumbnail : null);
  const latestRef = useRef(source);
  useEffect(() => {
    latestRef.current = source;
  });
  const key = keyOf(session, mxc, { sized, decrypted: source !== null });
  const [settled, setSettled] = useState<{
    readonly key: string;
    readonly state: MediaState;
  } | null>(null);

  useEffect(() => {
    if (key === null || session === null) {
      return undefined;
    }
    const load = { key, mxc, thumbnail: sized, source: latestRef.current };
    return start(session, load, (state) => {
      setSettled({ key, state });
    });
  }, [key, session, mxc, sized]);

  if (key === null) {
    return FAILED;
  }
  return settled?.key === key ? settled.state : LOADING;
}
