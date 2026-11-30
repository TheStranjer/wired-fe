/**
 * Saving a Matrix file (`m.file`): the bytes come from the authenticated
 * endpoint (through the shared cache), then a temporary link with the `download`
 * attribute hands the blob to the browser, since a plain link cannot send the
 * token. An encrypted file (WFE-395) is decrypted first and saved only if it
 * verifies.
 */
import { fileSource } from './encryptedMedia';
import { decryptedKey, matrixMediaCache, mediaKey } from './matrixMediaCache';
import { fetchMedia } from '../api/matrix/media';
import type { MatrixSession } from '../api/matrix/request';
import type { MatrixMedia } from '../matrix/lines/types';
import { fetchDecrypted } from '../matrix/mediaDecrypt';

/** How a download ended: the file was handed to the browser, it could not be fetched, or an encrypted file did not verify. */
type Download = 'saved' | 'failed' | 'unverified';

/** The cached file of {@link media}: decrypted when it is encrypted. */
async function acquire(
  session: MatrixSession,
  media: MatrixMedia,
): ReturnType<typeof matrixMediaCache.acquire> {
  const source = fileSource(media);
  if (source !== null) {
    return await matrixMediaCache.acquire(
      decryptedKey(session.baseUrl, media.url),
      async () => await fetchDecrypted(session, source),
    );
  }
  return await matrixMediaCache.acquire(
    mediaKey(session.baseUrl, media.url, null),
    async () => await fetchMedia(session, media.url),
  );
}

/** Downloads the file of {@link media} as `session`'s account. */
export async function downloadMedia(session: MatrixSession, media: MatrixMedia): Promise<Download> {
  const result = await acquire(session, media);
  if (!result.ok) {
    return result.error.kind === 'unverified' ? 'unverified' : 'failed';
  }
  const link = document.createElement('a');
  link.href = result.value.url;
  link.download = media.name;
  link.click();
  result.value.release();
  return 'saved';
}
