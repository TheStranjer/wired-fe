// @vitest-environment node
/**
 * Tests for secret storage, "4S" (WFE-392; spec "Secrets"): the check values
 * of a key description and the encryption of a secret, each against a
 * reference built straight from WebCrypto with the spec's recipe (HKDF-SHA-256,
 * zero salt, the secret's name as info; AES-CTR; HMAC-SHA-256 of the
 * ciphertext), the round trip, the cleared IV bit, and every way a key or a
 * stored secret can be wrong. Runs in the node environment, which has the
 * full WebCrypto.
 */
import { describe, expect, it, vi } from 'vitest';

import {
  SECRET_STORAGE_ALGORITHM,
  checkKey,
  decryptSecret,
  describeKey,
  encryptSecret,
  generateKeyId,
  generateSecretKey,
} from './secretStorage';
import { fromBase64, toBase64 } from '../lib/base64';

const KEY = Uint8Array.from({ length: 32 }, (_, index) => index + 1);
const OTHER = Uint8Array.from({ length: 32 }, (_, index) => index + 2);

/** What the spec's recipe makes of {@link data} under {@link key}, {@link info} and {@link iv}, by WebCrypto alone. */
async function reference(input: {
  key: Uint8Array<ArrayBuffer>;
  info: string;
  iv: Uint8Array<ArrayBuffer>;
  data: Uint8Array<ArrayBuffer>;
}): Promise<{ ciphertext: string; mac: string }> {
  const { key, info, iv, data } = input;
  const base = await crypto.subtle.importKey('raw', key, 'HKDF', false, ['deriveBits']);
  const salt = new Uint8Array(32);
  const hkdf = { name: 'HKDF', hash: 'SHA-256', salt, info: new TextEncoder().encode(info) };
  const bits = new Uint8Array(await crypto.subtle.deriveBits(hkdf, base, 512));
  const aes = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-CTR', false, [
    'encrypt',
  ]);
  const hmac = { name: 'HMAC', hash: 'SHA-256' };
  const macKey = await crypto.subtle.importKey('raw', bits.slice(32), hmac, false, ['sign']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-CTR', counter: iv, length: 64 }, aes, data),
  );
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', macKey, ciphertext));
  return { ciphertext: toBase64(ciphertext), mac: toBase64(mac) };
}

/** Makes every random byte 0xff, to show what the IV is cleared of. */
function allOnes(): void {
  vi.spyOn(crypto, 'getRandomValues').mockImplementation(
    <T extends ArrayBufferView | null>(array: T): T => {
      if (array !== null) {
        new Uint8Array(array.buffer).fill(0xff);
      }
      return array;
    },
  );
}

describe('new keys', () => {
  it('makes 32 random bytes of key', () => {
    expect(generateSecretKey()).toHaveLength(32);
    expect(generateSecretKey()).not.toStrictEqual(generateSecretKey());
  });

  it('makes 32 hex characters of key id', () => {
    expect(generateKeyId()).toMatch(/^[0-9a-f]{32}$/u);
    expect(generateKeyId()).not.toBe(generateKeyId());
  });
});

describe(describeKey, () => {
  it('names the algorithm and the key', async () => {
    const description = await describeKey(KEY, 'My key');

    expect(description).toMatchObject({ name: 'My key', algorithm: SECRET_STORAGE_ALGORITHM });
    expect(SECRET_STORAGE_ALGORITHM).toBe('m.secret_storage.v1.aes-hmac-sha2');
  });

  it('holds a 16-byte IV and the MAC of 32 zero bytes encrypted under it with the empty info', async () => {
    const { iv, mac } = await describeKey(KEY, 'k');

    const bytes = fromBase64(iv);
    const made = await reference({
      key: KEY,
      info: '',
      iv: bytes ?? KEY,
      data: new Uint8Array(32),
    });

    expect(bytes).toHaveLength(16);
    expect(iv).not.toContain('=');
    expect(mac).not.toContain('=');
    expect(mac).toBe(made.mac);
  });

  it('clears bit 63 of the IV', async () => {
    allOnes();

    const iv = fromBase64((await describeKey(KEY, 'k')).iv);

    expect(iv?.[8]).toBe(0x7f);
    expect(iv?.[7]).toBe(0xff);
    expect(iv?.[9]).toBe(0xff);
  });
});

describe(checkKey, () => {
  it('accepts the key the description was made for', async () => {
    await expect(checkKey(KEY, await describeKey(KEY, 'k'))).resolves.toBe(true);
  });

  it('refuses another key', async () => {
    await expect(checkKey(OTHER, await describeKey(KEY, 'k'))).resolves.toBe(false);
  });

  it('refuses a changed MAC and values that are not base64', async () => {
    const { iv, mac } = await describeKey(KEY, 'k');
    const changed = toBase64(Uint8Array.from(fromBase64(mac) ?? [], (byte) => byte ^ 1));

    await expect(checkKey(KEY, { iv, mac: changed })).resolves.toBe(false);
    await expect(checkKey(KEY, { iv, mac: '!' })).resolves.toBe(false);
    await expect(checkKey(KEY, { iv: '!', mac })).resolves.toBe(false);
  });

  it('refuses an IV that is not 16 bytes', async () => {
    const { mac } = await describeKey(KEY, 'k');

    await expect(checkKey(KEY, { iv: 'AAAA', mac })).resolves.toBe(false);
  });
});

describe('a secret in storage', () => {
  it('is encrypted the way the spec says', async () => {
    const secret = await encryptSecret(KEY, 'm.cross_signing.master', 'c2VlZA');

    const made = await reference({
      key: KEY,
      info: 'm.cross_signing.master',
      iv: fromBase64(secret.iv) ?? KEY,
      data: new TextEncoder().encode('c2VlZA'),
    });

    expect(secret.ciphertext).toBe(made.ciphertext);
    expect(secret.mac).toBe(made.mac);
    expect(fromBase64(secret.iv)).toHaveLength(16);
  });

  it('is read back with the key and the name it was written with', async () => {
    const secret = await encryptSecret(KEY, 'm.cross_signing.master', 'c2VlZA');

    await expect(decryptSecret(KEY, 'm.cross_signing.master', secret)).resolves.toBe('c2VlZA');
  });

  it('is read back from the padded base64 some other clients write', async () => {
    const secret = await encryptSecret(KEY, 'name', 'text');
    const pad = (text: string): string => text + '='.repeat((4 - (text.length % 4)) % 4);
    const padded = { iv: pad(secret.iv), ciphertext: pad(secret.ciphertext), mac: pad(secret.mac) };

    expect(padded.ciphertext).toContain('=');
    await expect(decryptSecret(KEY, 'name', padded)).resolves.toBe('text');
  });

  it('is not read with another key or another name', async () => {
    const secret = await encryptSecret(KEY, 'name', 'text');

    await expect(decryptSecret(OTHER, 'name', secret)).resolves.toBeNull();
    await expect(decryptSecret(KEY, 'other', secret)).resolves.toBeNull();
  });

  it('is not read when its ciphertext was changed', async () => {
    const secret = await encryptSecret(KEY, 'name', 'text');
    const changed = toBase64(Uint8Array.from(fromBase64(secret.ciphertext) ?? [], (b) => b ^ 1));

    await expect(
      decryptSecret(KEY, 'name', { ...secret, ciphertext: changed }),
    ).resolves.toBeNull();
  });

  it('is not read when a part is not base64 or the IV is the wrong size', async () => {
    const secret = await encryptSecret(KEY, 'name', 'text');

    await expect(decryptSecret(KEY, 'name', { ...secret, iv: '!' })).resolves.toBeNull();
    await expect(decryptSecret(KEY, 'name', { ...secret, iv: 'AAAA' })).resolves.toBeNull();
    await expect(decryptSecret(KEY, 'name', { ...secret, ciphertext: '!' })).resolves.toBeNull();
    await expect(decryptSecret(KEY, 'name', { ...secret, mac: '!' })).resolves.toBeNull();
  });

  it('clears bit 63 of the IV', async () => {
    allOnes();

    const iv = fromBase64((await encryptSecret(KEY, 'name', 'text')).iv);

    expect(iv?.[8]).toBe(0x7f);
  });
});
