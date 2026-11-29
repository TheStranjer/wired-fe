/**
 * Tests for the machine wrapper: it opens a machine for the user and device in
 * the named store, closes it, and deletes both databases of a store.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { closeMachine, deleteStore, openMachine } from './machine';

const loaded = vi.hoisted(() => {
  class UserId {
    readonly value: string;
    constructor(value: string) {
      this.value = value;
    }
  }
  class DeviceId {
    readonly value: string;
    constructor(value: string) {
      this.value = value;
    }
  }
  const machine = { close: vi.fn<() => void>() };
  const initialize = vi.fn<(user: UserId, device: DeviceId, store?: string) => Promise<unknown>>();
  return { UserId, DeviceId, machine, initialize };
});

vi.mock(import('./load'), () => ({
  loadCrypto: vi.fn(
    async () =>
      await Promise.resolve({
        UserId: loaded.UserId,
        DeviceId: loaded.DeviceId,
        OlmMachine: { initialize: loaded.initialize },
      } as never),
  ),
}));

/** What a fake `deleteDatabase` request does once the code has put its handlers on it. */
type Outcome = 'success' | 'error';

/** The fake request, with the two handlers the wrapper sets. */
type FakeRequest = {
  onsuccess: (() => void) | null;
  onerror: (() => void) | null;
  error: Error | null;
};

/** Installs an `indexedDB` whose `deleteDatabase` ends with {@link outcome}; the names asked for are returned. */
function stubIndexedDb(outcome: Outcome): string[] {
  const names: string[] = [];
  vi.stubGlobal('indexedDB', {
    deleteDatabase: (name: string): FakeRequest => {
      names.push(name);
      const request: FakeRequest = {
        onsuccess: null,
        onerror: null,
        error: outcome === 'error' ? new Error('blocked') : null,
      };
      queueMicrotask(() => {
        (outcome === 'success' ? request.onsuccess : request.onerror)?.();
      });
      return request;
    },
  });
  return names;
}

describe('the machine wrapper', () => {
  beforeEach(() => {
    loaded.machine.close.mockReset();
    loaded.initialize.mockReset();
    loaded.initialize.mockResolvedValue(loaded.machine);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens a machine for the user and device in the named store', async () => {
    const machine = await openMachine({
      userId: '@lain:wired.example',
      deviceId: 'ABCDEFGHIJ',
      storeName: 'wired-crypto-1',
    });

    expect(machine).toBe(loaded.machine);
    expect(loaded.initialize).toHaveBeenCalledWith(
      expect.objectContaining({ value: '@lain:wired.example' }),
      expect.objectContaining({ value: 'ABCDEFGHIJ' }),
      'wired-crypto-1',
    );
  });

  it('closes the machine', () => {
    closeMachine(loaded.machine as never);

    expect(loaded.machine.close).toHaveBeenCalledTimes(1);
  });

  it('deletes both databases of a store', async () => {
    const names = stubIndexedDb('success');

    await deleteStore('wired-crypto-1');

    expect(names).toStrictEqual([
      'wired-crypto-1::matrix-sdk-crypto',
      'wired-crypto-1::matrix-sdk-crypto-meta',
    ]);
  });

  it('fails when the browser refuses to delete', async () => {
    stubIndexedDb('error');

    await expect(deleteStore('wired-crypto-1')).rejects.toThrow(
      'wired-crypto-1::matrix-sdk-crypto',
    );
  });
});
