/**
 * The keys of encrypted Matrix attachments, for the views (WFE-395). A line's
 * {@link MatrixMedia} carries the `file` that opens its file and the
 * `thumbnailFile` that opens its thumbnail; {@link fileSource} and
 * {@link thumbnailSource} turn them into what the media loader takes. A media
 * window shows a file by its address alone (the window's state is saved, and
 * keys must not be), so the line that opens one leaves the key in a registry
 * in memory, and the window looks it up there. After a reload the registry is
 * empty until the line is opened again.
 */
import type { MatrixMedia } from '../matrix/lines/types';
import type { EncryptedSource } from '../matrix/mediaDecrypt';

/** The sources of the files opened in media windows, by address. */
const OPENED = new Map<string, EncryptedSource>();

/** The key of the file of {@link media}, or null when the file is not encrypted. */
export function fileSource(media: MatrixMedia): EncryptedSource | null {
  return media.file === undefined ? null : { file: media.file, mimetype: media.mimetype };
}

/** The key of the thumbnail of {@link media}, or null when it has none or it is not encrypted. */
export function thumbnailSource(media: MatrixMedia): EncryptedSource | null {
  return media.thumbnailFile === undefined
    ? null
    : { file: media.thumbnailFile, mimetype: media.thumbnailMimetype ?? null };
}

/** Leaves the key of the file of {@link media} where a media window can find it. */
export function rememberOpened(media: MatrixMedia): void {
  const source = fileSource(media);
  if (source !== null) {
    OPENED.set(media.url, source);
  }
}

/** The key of the encrypted file at {@link mxc} that a line opened, or null. */
export function openedSource(mxc: string): EncryptedSource | null {
  return OPENED.get(mxc) ?? null;
}
