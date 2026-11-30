/**
 * The `info` an image message gets beyond its type and size (WFE-388,
 * `instant_messaging` `m.image`): `w` and `h`, and for an image over 800 px a
 * thumbnail the client made (./imageProbe), uploaded as its own file and named
 * by `thumbnail_url` (`thumbnail_file` in an encrypted room, WFE-395, ./placeFile)
 * with its `thumbnail_info`. A thumbnail that cannot be made or uploaded is
 * left out: the full image still goes.
 */
import { probeImage } from './imageProbe';
import { type Placement, placeFile, placedFields } from './placeFile';
import type { MatrixSession } from './session';

/** The `w`, `h` and thumbnail fields of the `info` of {@link file}; empty when the browser cannot decode it. */
export async function imageThumbnail(
  session: MatrixSession,
  file: Blob,
  how: Placement,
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
  const sent = await placeFile(session, { file: thumbnail.blob, filename: 'thumbnail' }, how);
  if (!sent.ok) {
    return size;
  }
  const { blob } = thumbnail;
  return {
    ...size,
    ...placedFields(sent.value, true),
    thumbnail_info: { w: thumbnail.w, h: thumbnail.h, mimetype: blob.type, size: blob.size },
  };
}
