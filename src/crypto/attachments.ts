/**
 * Matrix encrypted attachments (WFE-395; spec "Sending encrypted attachments"),
 * over WebCrypto: pure functions from the bytes of a file to the ciphertext
 * that is uploaded and the `file` description that goes in the event, and back.
 * The key is a random AES-256 key in JWK form (`A256CTR`); the IV is 16 bytes,
 * 8 random ones followed by 8 zero ones for the counter; the SHA-256 of the
 * ciphertext is in the description and is checked before anything is decrypted.
 */
import { fromBase64, toBase64 } from '../lib/base64';
import { type Result, err, ok } from '../lib/result';

/** The key of an encrypted file: an AES-256-CTR key as a JSON Web Key. */
type AttachmentKey = {
  readonly kty: 'oct';
  readonly key_ops: readonly ['encrypt', 'decrypt'];
  readonly alg: 'A256CTR';
  /** The key, unpadded base64url. */
  readonly k: string;
  readonly ext: true;
};

/** What an event's `file` says of an encrypted file, beyond where it is stored. */
export type EncryptedFile = {
  readonly key: AttachmentKey;
  /** The IV, unpadded base64. */
  readonly iv: string;
  /** The SHA-256 of the ciphertext, unpadded base64. */
  readonly hashes: { readonly sha256: string };
  readonly v: 'v2';
};

/** A file encrypted for upload: the bytes to upload and what the event says of them. */
type EncryptedAttachment = {
  readonly ciphertext: Uint8Array<ArrayBuffer>;
  readonly file: EncryptedFile;
};

/** Why a file was not decrypted: its hash or its description did not check out. */
type AttachmentError = 'unverified';

/** The refusal of a file that does not check out; a code for callers, not text for a reader. */
const UNVERIFIED: AttachmentError = 'unverified';

/** Bytes of a key. */
const KEY_BYTES = 32;

/** Bytes of an IV, and how many of them are random; the rest is the counter. */
const IV_BYTES = 16;
const IV_RANDOM_BYTES = 8;

/** Unpadded base64url of {@link bytes}. */
function toBase64Url(bytes: Uint8Array): string {
  return toBase64(bytes).replaceAll('+', '-').replaceAll('/', '_');
}

/** The bytes of {@link text} in base64url or base64, null when it is neither. */
function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  return fromBase64(text.replaceAll('-', '+').replaceAll('_', '/'));
}

/** A new IV: eight random bytes and a zero counter. */
function newIv(): Uint8Array<ArrayBuffer> {
  const iv = new Uint8Array(IV_BYTES);
  iv.set(crypto.getRandomValues(new Uint8Array(IV_RANDOM_BYTES)));
  return iv;
}

/** The AES-CTR parameters for {@link iv}: the counter is the low 64 bits. */
function counter(iv: Uint8Array<ArrayBuffer>): AesCtrParams {
  return { name: 'AES-CTR', counter: iv, length: 64 };
}

/** The SHA-256 of {@link bytes}. */
async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
}

/** Whether two byte strings are the same. */
function same(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

/** The JWK of the raw key {@link raw}. */
function jwkOf(raw: Uint8Array): AttachmentKey {
  return {
    kty: 'oct',
    key_ops: ['encrypt', 'decrypt'],
    alg: 'A256CTR',
    k: toBase64Url(raw),
    ext: true,
  };
}

/**
 * Encrypts {@link bytes} under a new random key and IV. The result holds the
 * ciphertext to upload (as `application/octet-stream`) and the `file` fields
 * the event carries; the caller adds the `url` the upload returns.
 */
export async function encryptAttachment(
  bytes: Uint8Array<ArrayBuffer>,
): Promise<EncryptedAttachment> {
  const raw = crypto.getRandomValues(new Uint8Array(KEY_BYTES));
  const iv = newIv();
  const key = await crypto.subtle.importKey('raw', raw, 'AES-CTR', false, ['encrypt']);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(counter(iv), key, bytes));
  const file = {
    key: jwkOf(raw),
    iv: toBase64(iv),
    hashes: { sha256: toBase64(await sha256(ciphertext)) },
    v: 'v2',
  } as const;
  return { ciphertext, file };
}

/** The AES key of {@link file}, null when its JWK is not a usable A256CTR key. */
async function importKey(file: EncryptedFile): Promise<CryptoKey | null> {
  const raw = fromBase64Url(file.key.k);
  if (raw?.length !== KEY_BYTES) {
    return null;
  }
  return await crypto.subtle.importKey('raw', raw, 'AES-CTR', false, ['decrypt']);
}

/** The plain bytes of {@link ciphertext}, decrypted under {@link file}'s key and IV. */
async function open(
  ciphertext: Uint8Array<ArrayBuffer>,
  file: EncryptedFile,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const iv = fromBase64(file.iv);
  const key = await importKey(file);
  if (iv?.length !== IV_BYTES || key === null) {
    return null;
  }
  return new Uint8Array(await crypto.subtle.decrypt(counter(iv), key, ciphertext));
}

/**
 * Decrypts {@link ciphertext} as {@link file} describes it. The SHA-256 of the
 * ciphertext is checked first, and a mismatch, or a description that cannot be
 * used, is refused (`unverified`) without decrypting anything.
 */
export async function decryptAttachment(
  ciphertext: Uint8Array<ArrayBuffer>,
  file: EncryptedFile,
): Promise<Result<Uint8Array<ArrayBuffer>, AttachmentError>> {
  const expected = fromBase64(file.hashes.sha256);
  if (expected === null || !same(expected, await sha256(ciphertext))) {
    return err(UNVERIFIED);
  }
  const plain = await open(ciphertext, file);
  return plain === null ? err(UNVERIFIED) : ok(plain);
}
