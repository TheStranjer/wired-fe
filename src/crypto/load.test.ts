/** Tests for the lazy loader of the encryption wasm: one import, one init. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const initAsync = vi.hoisted(() => vi.fn<() => Promise<void>>());

vi.mock(import('@matrix-org/matrix-sdk-crypto-wasm'), () => ({ initAsync }));

/** A fresh copy of the loader, so its memo starts empty. */
async function freshLoader() {
  vi.resetModules();
  return import('./load');
}

describe('loadCrypto', () => {
  beforeEach(() => {
    initAsync.mockReset();
    initAsync.mockResolvedValue(undefined);
  });

  it('initialises once however many times it is called', async () => {
    const { loadCrypto } = await freshLoader();

    const [first, second] = await Promise.all([loadCrypto(), loadCrypto()]);
    const third = await loadCrypto();

    expect(initAsync).toHaveBeenCalledTimes(1);
    expect(first).toBe(second);
    expect(third).toBe(first);
    expect(first.initAsync).toBe(initAsync);
  });

  it('tries again after a failed load', async () => {
    const { loadCrypto } = await freshLoader();
    initAsync.mockRejectedValueOnce(new Error('wasm fetch failed'));

    await expect(loadCrypto()).rejects.toThrow('wasm fetch failed');
    await expect(loadCrypto()).resolves.toHaveProperty('initAsync');

    expect(initAsync).toHaveBeenCalledTimes(2);
  });
});
