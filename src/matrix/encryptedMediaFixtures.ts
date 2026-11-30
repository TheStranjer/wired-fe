/**
 * Fixtures for the tests of encrypted attachments (WFE-395): a file really
 * encrypted with the app's own functions, so a view can be served its
 * ciphertext and has to decrypt it, and a copy of that ciphertext with one
 * byte changed, which must be refused.
 */
import type { EncryptedRef } from '../crypto/attachmentFile';
import { encryptAttachment } from '../crypto/attachments';

/** A file encrypted and where it is said to be stored. */
type Sealed = {
  readonly file: EncryptedRef;
  readonly ciphertext: Uint8Array<ArrayBuffer>;
};

/** {@link plain} encrypted, as stored at {@link mxc}. */
export async function seal(mxc: string, plain: Uint8Array<ArrayBuffer>): Promise<Sealed> {
  const { ciphertext, file } = await encryptAttachment(plain);
  return { ciphertext, file: { ...file, url: mxc } };
}

/** {@link sealed} with a byte added to its ciphertext: its hash no longer matches. */
export function tampered(sealed: Sealed): Sealed {
  return { ...sealed, ciphertext: new Uint8Array([...sealed.ciphertext, 0]) };
}
