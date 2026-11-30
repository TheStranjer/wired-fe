/**
 * Matrix secret storage, "4S" (WFE-392; spec "Secrets", algorithm
 * `m.secret_storage.v1.aes-hmac-sha2`), over WebCrypto: pure functions from a
 * 32-byte secret-storage key to the account data a key description and an
 * encrypted secret are made of. HKDF-SHA-256 with a zero salt turns the key
 * into an AES-CTR key and an HMAC-SHA-256 key (the secret's name is the HKDF
 * info; the key's own check value uses the empty string); the IV has bit 63
 * cleared, so the counter never carries into the nonce half.
 */
import { KEY_LENGTH } from './recoveryKey';
import { fromBase64, toBase64 } from '../lib/base64';

/** The one algorithm this module speaks. */
export const SECRET_STORAGE_ALGORITHM = 'm.secret_storage.v1.aes-hmac-sha2';

/** The account data `m.secret_storage.key.<id>` of a key. */
type KeyDescription = {
  readonly name: string;
  readonly algorithm: typeof SECRET_STORAGE_ALGORITHM;
  /** The IV of the check value, unpadded base64. */
  readonly iv: string;
  /** The MAC of 32 zero bytes encrypted under that IV, unpadded base64. */
  readonly mac: string;
};

/** One secret encrypted under a key: the value under its key id in the secret's `encrypted` map. */
type EncryptedSecret = {
  readonly iv: string;
  readonly ciphertext: string;
  readonly mac: string;
};

/** The two keys one HKDF run makes. */
type Derived = { readonly aes: CryptoKey; readonly mac: CryptoKey };

/** The HKDF salt: 32 zero bytes. */
const SALT = new Uint8Array(32);

/** Bytes in an AES-CTR IV. */
const IV_LENGTH = 16;

/** The bytes the check value encrypts. */
const ZEROS = new Uint8Array(KEY_LENGTH);

/** A new secret-storage key: 32 random bytes. */
export function generateSecretKey(): Uint8Array<ArrayBuffer> {
  return crypto.getRandomValues(new Uint8Array(KEY_LENGTH));
}

/** A new key id: 16 random bytes as hex. */
export function generateKeyId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** The AES and MAC keys {@link key} gives for the HKDF {@link info}. */
async function derive(key: Uint8Array<ArrayBuffer>, info: string): Promise<Derived> {
  const base = await crypto.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits']);
  const params = {
    name: 'HKDF',
    hash: 'SHA-256',
    salt: SALT,
    info: new TextEncoder().encode(info),
  };
  const bits = new Uint8Array(await crypto.subtle.deriveBits(params, base, 512));
  const aes = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-CTR', false, [
    'encrypt',
    'decrypt',
  ]);
  const mac = await crypto.subtle.importKey(
    'raw',
    bits.slice(32),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
  return { aes, mac };
}

/** Sixteen random bytes with bit 63 cleared. */
function newIv(): Uint8Array<ArrayBuffer> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const view = new DataView(iv.buffer);
  view.setUint8(8, view.getUint8(8) & 0x7f);
  return iv;
}

/** The AES-CTR parameters for {@link iv}. */
function counter(iv: Uint8Array<ArrayBuffer>): AesCtrParams {
  return { name: 'AES-CTR', counter: iv, length: 64 };
}

/** {@link data} encrypted under {@link keys} and {@link iv}, and the MAC of the ciphertext. */
async function seal(
  keys: Derived,
  iv: Uint8Array<ArrayBuffer>,
  data: Uint8Array<ArrayBuffer>,
): Promise<{
  readonly ciphertext: Uint8Array<ArrayBuffer>;
  readonly mac: Uint8Array<ArrayBuffer>;
}> {
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt(counter(iv), keys.aes, data));
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', keys.mac, ciphertext));
  return { ciphertext, mac };
}

/** The description of {@link key}, with the check values that tell a right key from a wrong one. */
export async function describeKey(
  key: Uint8Array<ArrayBuffer>,
  name: string,
): Promise<KeyDescription> {
  const iv = newIv();
  const { mac } = await seal(await derive(key, ''), iv, ZEROS);
  return { name, algorithm: SECRET_STORAGE_ALGORITHM, iv: toBase64(iv), mac: toBase64(mac) };
}

/** Whether {@link key} matches the check values of {@link description}. */
export async function checkKey(
  key: Uint8Array<ArrayBuffer>,
  description: Pick<KeyDescription, 'iv' | 'mac'>,
): Promise<boolean> {
  const iv = fromBase64(description.iv);
  const mac = fromBase64(description.mac);
  if (iv?.length !== IV_LENGTH || mac === null) {
    return false;
  }
  const keys = await derive(key, '');
  const { ciphertext } = await seal(keys, iv, ZEROS);
  return await crypto.subtle.verify('HMAC', keys.mac, mac, ciphertext);
}

/** The secret called {@link name} (such as `m.cross_signing.master`) with the value {@link plaintext}, encrypted under {@link key}. */
export async function encryptSecret(
  key: Uint8Array<ArrayBuffer>,
  name: string,
  plaintext: string,
): Promise<EncryptedSecret> {
  const iv = newIv();
  const sealed = await seal(await derive(key, name), iv, new TextEncoder().encode(plaintext));
  return {
    iv: toBase64(iv),
    ciphertext: toBase64(sealed.ciphertext),
    mac: toBase64(sealed.mac),
  };
}

/** The value of the secret {@link name} in {@link secret}; null when it is damaged or {@link key} is not the key it was encrypted under. */
export async function decryptSecret(
  key: Uint8Array<ArrayBuffer>,
  name: string,
  secret: EncryptedSecret,
): Promise<string | null> {
  const iv = fromBase64(secret.iv);
  const ciphertext = fromBase64(secret.ciphertext);
  const mac = fromBase64(secret.mac);
  if (iv?.length !== IV_LENGTH || ciphertext === null || mac === null) {
    return null;
  }
  const keys = await derive(key, name);
  if (!(await crypto.subtle.verify('HMAC', keys.mac, mac, ciphertext))) {
    return null;
  }
  const plain = await crypto.subtle.decrypt(counter(iv), keys.aes, ciphertext);
  return new TextDecoder().decode(plain);
}
