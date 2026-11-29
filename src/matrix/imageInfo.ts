/**
 * The `info` an image message gets beyond its type and size (WFE-388,
 * `instant_messaging` `m.image`): `w` and `h`, and for an image over 800 px a
 * thumbnail the client made (./imageProbe), uploaded as its own file and named
 * by `thumbnail_url` with its `thumbnail_info`. A thumbnail that cannot be made
 * or uploaded is left out: the full image still goes.
 */
import { probeImage } from './imageProbe';
import type { MatrixSession } from './session';
import { uploadWithin } from '../api/matrix/media';

/** The `w`, `h` and thumbnail fields of the `info` of {@link file}; empty when the browser cannot decode it. */
export async function imageThumbnail(
  session: MatrixSession,
  file: Blob,
  limit: number | null,
): Promise<Record<string, unknown>> {
  const facts = await probeImage(file);
  if (facts === null) {
    return {};
  }
  const size = { w: facts.w, h: facts.h };
  const { thumbnail } = facts;
  if (thumbnail === null) {
    return size;
  }
  const sent = await uploadWithin(session, { file: thumbnail.blob, filename: 'thumbnail' }, limit);
  if (!sent.ok) {
    return size;
  }
  const { blob } = thumbnail;
  return {
    ...size,
    thumbnail_url: sent.value,
    thumbnail_info: { w: thumbnail.w, h: thumbnail.h, mimetype: blob.type, size: blob.size },
  };
}
