/**
 * Tests for encrypted attachments (WFE-395): the round trip, the shape of the
 * key and the IV, the hash of the ciphertext, and the refusal of a file whose
 * hash does not match or whose description cannot be used.
 */
import { describe, expect, it } from 'vitest';

import { decryptAttachment, encryptAttachment } from './attachments';
import { fromBase64, toBase64 } from '../lib/base64';

const PLAIN = new TextEncoder().encode('the wired is real');

/** The SHA-256 of {@link bytes}, unpadded base64. */
async function hashOf(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  return toBase64(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}

describe(encryptAttachment, () => {
  it('gives ciphertext as long as the file that is not the file', async () => {
    const { ciphertext } = await encryptAttachment(PLAIN);

    expect(ciphertext).toHaveLength(PLAIN.length);
    expect(ciphertext).not.toStrictEqual(PLAIN);
  });

  it('makes a v2 description with a 256-bit A256CTR key in JWK form', async () => {
    const { file } = await encryptAttachment(PLAIN);

    expect(file).toMatchObject({
      v: 'v2',
      key: { kty: 'oct', key_ops: ['encrypt', 'decrypt'], alg: 'A256CTR', ext: true },
    });
    expect(file.key.k).toMatch(/^[A-Za-z0-9_-]{43}$/u);
  });

  it('uses a 16-byte IV whose low 8 bytes are zero', async () => {
    const { file } = await encryptAttachment(PLAIN);

    const iv = fromBase64(file.iv);

    expect(iv).toHaveLength(16);
    expect(Array.from(iv?.slice(8) ?? [1])).toStrictEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(file.iv).not.toContain('=');
  });

  it('names the SHA-256 of the ciphertext, unpadded', async () => {
    const { ciphertext, file } = await encryptAttachment(PLAIN);

    expect(file.hashes).toStrictEqual({ sha256: await hashOf(ciphertext) });
    expect(file.hashes.sha256).not.toContain('=');
  });

  it('uses a new key and IV every time', async () => {
    const one = await encryptAttachment(PLAIN);
    const two = await encryptAttachment(PLAIN);

    expect(one.file.key.k).not.toBe(two.file.key.k);
    expect(one.file.iv).not.toBe(two.file.iv);
  });
});

describe(decryptAttachment, () => {
  it('gives back the file that was encrypted', async () => {
    const { ciphertext, file } = await encryptAttachment(PLAIN);

    const result = await decryptAttachment(ciphertext, file);

    expect(result.ok).toBe(true);
    expect(result.ok ? Array.from(result.value) : []).toStrictEqual(Array.from(PLAIN));
  });

  it('refuses ciphertext whose hash does not match, decrypting nothing', async () => {
    const { ciphertext, file } = await encryptAttachment(PLAIN);
    const changed = ciphertext.slice();
    changed[0] = (changed[0] ?? 0) ^ 1;

    const result = await decryptAttachment(changed, file);

    expect(result).toStrictEqual({ ok: false, error: 'unverified' });
  });

  it('refuses a hash that is not base64', async () => {
    const { ciphertext, file } = await encryptAttachment(PLAIN);

    const result = await decryptAttachment(ciphertext, { ...file, hashes: { sha256: '***' } });

    expect(result).toStrictEqual({ ok: false, error: 'unverified' });
  });

  it('refuses a key that is not 32 bytes', async () => {
    const { ciphertext, file } = await encryptAttachment(PLAIN);

    const result = await decryptAttachment(ciphertext, {
      ...file,
      key: { ...file.key, k: 'AAAA' },
    });

    expect(result).toStrictEqual({ ok: false, error: 'unverified' });
  });

  it('refuses an IV that is not 16 bytes', async () => {
    const { ciphertext, file } = await encryptAttachment(PLAIN);

    const result = await decryptAttachment(ciphertext, { ...file, iv: 'AAAA' });

    expect(result).toStrictEqual({ ok: false, error: 'unverified' });
  });
});
