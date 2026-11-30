/**
 * Fetching an encrypted attachment and opening it (WFE-395; spec "Sending
 * encrypted attachments"). The ciphertext comes from the same authenticated
 * download as any media (`fetchMedia`); its SHA-256 is checked against the
 * event's `file.hashes` before anything is decrypted, and the plain bytes
 * become a blob of the real content type (`info.mimetype`) that the media
 * views show like any other. A file whose hash does not match, or whose
 * description cannot be used, is `unverified`, and nothing of it is shown.
 */
import type { ApiError } from '../api/errors';
import { fetchMedia } from '../api/matrix/media';
import type { MatrixSession } from '../api/matrix/request';
import type { EncryptedRef } from '../crypto/attachmentFile';
import { decryptAttachment } from '../crypto/attachments';
import { type Result, err, ok } from '../lib/result';

/** An encrypted file to show: what opens it and the content type its bytes have. */
export type EncryptedSource = {
  readonly file: EncryptedRef;
  /** `info.mimetype` (or `thumbnail_info.mimetype`); null when the sender gave none. */
  readonly mimetype: string | null;
};

/** Why a file could not be had: the request failed, or the file did not check out. */
export type MediaFailure = ApiError | { readonly kind: 'unverified' };

/**
 * Fetches the ciphertext {@link source} names, verifies and decrypts it, and
 * returns the plain file as a blob. Never throws.
 */
export async function fetchDecrypted(
  session: MatrixSession,
  source: EncryptedSource,
): Promise<Result<Blob, MediaFailure>> {
  const fetched = await fetchMedia(session, source.file.url);
  if (!fetched.ok) {
    return fetched;
  }
  const ciphertext = new Uint8Array(await fetched.value.arrayBuffer());
  const plain = await decryptAttachment(ciphertext, source.file);
  if (!plain.ok) {
    return err({ kind: 'unverified' });
  }
  return ok(new Blob([plain.value], { type: source.mimetype ?? '' }));
}
