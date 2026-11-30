/**
 * Tests for the secret storage reads (WFE-396): a key's check values and a
 * secret's copy under one key come back when the account data fits its schema
 * and are null when it is missing, belongs to another key or algorithm, or is
 * damaged. The account data call is a fake.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getAccountData } from './accountData';
import { getKeyCheck, getStoredSecret } from './secretStorage';
import { MATRIX_SESSION } from '../../test/matrixCalls';

vi.mock(import('./accountData'), () => ({ getAccountData: vi.fn(), setAccountData: vi.fn() }));

const USER = '@lain:wired.example';
const ALGORITHM = 'm.secret_storage.v1.aes-hmac-sha2';
const COPY = { iv: 'aXY', ciphertext: 'Y2lwaGVy', mac: 'bWFj' };

/** Makes the account data call answer with {@link content}. */
function answer(content: unknown): void {
  vi.mocked(getAccountData).mockResolvedValue({ ok: true, value: content as never });
}

/** Reads the secret `m.cross_signing.master` under the key `k1`. */
async function secret(): ReturnType<typeof getStoredSecret> {
  return await getStoredSecret(MATRIX_SESSION, {
    userId: USER,
    type: 'm.cross_signing.master',
    keyId: 'k1',
  });
}

describe(getKeyCheck, () => {
  beforeEach(() => {
    vi.mocked(getAccountData).mockReset();
  });

  it('reads the check values of the key description', async () => {
    answer({ name: 'x', algorithm: ALGORITHM, iv: 'aXY', mac: 'bWFj' });

    await expect(getKeyCheck(MATRIX_SESSION, USER, 'k1')).resolves.toStrictEqual({
      algorithm: ALGORITHM,
      iv: 'aXY',
      mac: 'bWFj',
    });
    expect(getAccountData).toHaveBeenCalledExactlyOnceWith(MATRIX_SESSION, {
      userId: USER,
      type: 'm.secret_storage.key.k1',
    });
  });

  it('answers null for another algorithm', async () => {
    answer({ algorithm: 'm.other', iv: 'aXY', mac: 'bWFj' });

    await expect(getKeyCheck(MATRIX_SESSION, USER, 'k1')).resolves.toBeNull();
  });

  it('answers null for a description without check values', async () => {
    answer({ algorithm: ALGORITHM });

    await expect(getKeyCheck(MATRIX_SESSION, USER, 'k1')).resolves.toBeNull();
  });

  it('answers null when the account data cannot be read', async () => {
    vi.mocked(getAccountData).mockResolvedValue({
      ok: false,
      error: { kind: 'network', message: 'down' },
    });

    await expect(getKeyCheck(MATRIX_SESSION, USER, 'k1')).resolves.toBeNull();
  });
});

describe(getStoredSecret, () => {
  beforeEach(() => {
    vi.mocked(getAccountData).mockReset();
  });

  it('reads the copy under the key id', async () => {
    answer({ encrypted: { k1: COPY, k2: { iv: 'other' } } });

    await expect(secret()).resolves.toStrictEqual(COPY);
    expect(getAccountData).toHaveBeenCalledExactlyOnceWith(MATRIX_SESSION, {
      userId: USER,
      type: 'm.cross_signing.master',
    });
  });

  it('answers null when the secret is stored under another key only', async () => {
    answer({ encrypted: { k2: COPY } });

    await expect(secret()).resolves.toBeNull();
  });

  it('answers null for a damaged copy', async () => {
    answer({ encrypted: { k1: { iv: 'aXY' } } });

    await expect(secret()).resolves.toBeNull();
  });

  it('answers null for a secret without an encrypted map', async () => {
    answer({ other: 1 });

    await expect(secret()).resolves.toBeNull();
  });

  it('answers null when the account data cannot be read', async () => {
    vi.mocked(getAccountData).mockResolvedValue({
      ok: false,
      error: { kind: 'network', message: 'down' },
    });

    await expect(secret()).resolves.toBeNull();
  });
});
