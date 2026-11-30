/**
 * Putting a file in the content repository for an event to name (WFE-388,
 * WFE-395). In a plain room the file goes up as it is and the event names its
 * `url`. In an encrypted room the file is encrypted first (`src/crypto/
 * attachments`), the ciphertext goes up as `application/octet-stream` under a
 * neutral file name, and the event carries a `file` object (the address, the
 * key, the IV and the hash) in place of the `url`; a thumbnail likewise is a
 * `thumbnail_file` instead of a `thumbnail_url`.
 */
import type { MatrixSession } from './session';
import type { ApiError } from '../api/errors';
import { type Upload, uploadWithin } from '../api/matrix/media';
import type { EncryptedRef } from '../crypto/attachmentFile';
import { encryptAttachment } from '../crypto/attachments';
import { type Result, err, ok } from '../lib/result';

/** How a file goes up: the server's upload limit (null for none), and whether it is encrypted first. */
export type Placement = {
  readonly limit: number | null;
  readonly encrypted: boolean;
};

/** Where an uploaded file is: its address, or its address with the key that opens it. */
type Placed =
  | { readonly kind: 'plain'; readonly url: string }
  | { readonly kind: 'encrypted'; readonly file: EncryptedRef };

/** The file name an encrypted upload goes under: the real one stays in the encrypted event. */
const ENCRYPTED_NAME = 'encrypted';

/** Uploads the encrypted bytes of {@link upload}; the file object that opens them. */
async function placeEncrypted(
  session: MatrixSession,
  upload: Upload,
  limit: number | null,
): Promise<Result<Placed, ApiError>> {
  const bytes = new Uint8Array(await upload.file.arrayBuffer());
  const { ciphertext, file } = await encryptAttachment(bytes);
  const blob = new Blob([ciphertext], { type: 'application/octet-stream' });
  const sent = await uploadWithin(session, { file: blob, filename: ENCRYPTED_NAME }, limit);
  if (!sent.ok) {
    return err(sent.error);
  }
  const placed: Placed = { kind: 'encrypted', file: { ...file, url: sent.value } };
  return ok(placed);
}

/**
 * Uploads {@link upload} as {@link how} says and gives back where it is. A
 * file over the limit, or a refusal of the homeserver, is the error.
 */
export async function placeFile(
  session: MatrixSession,
  upload: Upload,
  how: Placement,
): Promise<Result<Placed, ApiError>> {
  if (how.encrypted) {
    return await placeEncrypted(session, upload, how.limit);
  }
  const sent = await uploadWithin(session, upload, how.limit);
  if (!sent.ok) {
    return sent;
  }
  const placed: Placed = { kind: 'plain', url: sent.value };
  return ok(placed);
}

/**
 * The content fields that name {@link placed}: `url` or `file`, and for a
 * thumbnail `thumbnail_url` or `thumbnail_file`.
 */
export function placedFields(placed: Placed, thumbnail: boolean): Record<string, unknown> {
  const prefix = thumbnail ? 'thumbnail_' : '';
  return placed.kind === 'plain'
    ? { [`${prefix}url`]: placed.url }
    : { [`${prefix}file`]: placed.file };
}
