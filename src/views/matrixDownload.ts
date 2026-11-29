/**
 * Saving a Matrix file (`m.file`): the bytes come from the authenticated
 * endpoint (through the shared cache), then a temporary link with the `download`
 * attribute hands the blob to the browser, since a plain link cannot send the
 * token.
 */
import { matrixMediaCache, mediaKey } from './matrixMediaCache';
import { fetchMedia } from '../api/matrix/media';
import type { MatrixSession } from '../api/matrix/request';
import type { MatrixMedia } from '../matrix/lines/types';

/** Downloads the file of {@link media} as `session`'s account; false when it could not be fetched. */
export async function downloadMedia(session: MatrixSession, media: MatrixMedia): Promise<boolean> {
  const key = mediaKey(session.baseUrl, media.url, null);
  const result = await matrixMediaCache.acquire(
    key,
    async () => await fetchMedia(session, media.url),
  );
  if (!result.ok) {
    return false;
  }
  const link = document.createElement('a');
  link.href = result.value.url;
  link.download = media.name;
  link.click();
  result.value.release();
  return true;
}
