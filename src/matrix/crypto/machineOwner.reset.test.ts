/**
 * Tests for a store left by an earlier device of the account (WFE-422): it is
 * deleted once and opened afresh, and any other failure stays a failure. The
 * library module and `navigator.locks` are faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { isOtherDeviceStore } from './machineEntry';
import {
  machineFor,
  machineStateFor,
  startMachine,
  startedKeys,
  stopMachine,
} from './machineOwner';
import { deleteStore, openMachine } from '../../crypto/machine';
import { hashString } from '../../lib/hashString';
import { type FakeLocks, installFakeLocks, removeFakeLocks } from '../../test/fakeLocks';

vi.mock(import('../../crypto/machine'), () => ({
  openMachine: vi.fn(),
  closeMachine: vi.fn(),
  deleteStore: vi.fn(),
}));

const WANDA = {
  accountKey: 'https://wired1.test#1',
  userId: '@wanda:wired1.test',
  deviceId: 'LPQIAW4K0L',
};

const MISMATCH =
  "the account in the store doesn't match the account in the constructor: " +
  'expected @wanda:wired1.test:D3XJR3VGBK, got @wanda:wired1.test:LPQIAW4K0L';

/** A machine the fake library hands out. */
type Machine = Awaited<ReturnType<typeof openMachine>>;

describe('a store of an earlier device', () => {
  let locks: FakeLocks;
  const notify = vi.fn<(state: string) => void>();
  const machine = { close: vi.fn() } as unknown as Machine;

  beforeEach(() => {
    locks = installFakeLocks();
    notify.mockReset();
    vi.mocked(openMachine).mockReset();
    vi.mocked(openMachine).mockResolvedValue(machine);
    vi.mocked(deleteStore).mockReset();
  });

  afterEach(async () => {
    await Promise.all(startedKeys().map(stopMachine));
    removeFakeLocks();
  });

  it('is deleted and opened afresh, and the listener hears reset then open', async () => {
    vi.mocked(openMachine).mockRejectedValueOnce(new Error(MISMATCH));

    startMachine(WANDA, notify);

    await expect(machineFor(WANDA.accountKey)).resolves.toBe(machine);
    expect(deleteStore).toHaveBeenCalledExactlyOnceWith(
      `wired-crypto-${hashString(WANDA.accountKey)}`,
    );
    expect(openMachine).toHaveBeenCalledTimes(2);
    expect(notify.mock.calls).toStrictEqual([['reset'], ['open']]);
    expect(machineStateFor(WANDA.accountKey)).toBe('open');
  });

  it('is not deleted when the machine fails for another reason', async () => {
    vi.mocked(openMachine).mockRejectedValueOnce(new Error('no wasm'));

    startMachine(WANDA, notify);

    await expect(machineFor(WANDA.accountKey)).rejects.toThrow('no wasm');
    expect(deleteStore).not.toHaveBeenCalled();
    expect(notify).toHaveBeenCalledExactlyOnceWith('failed');
  });

  it('is deleted only once when the second attempt fails too', async () => {
    vi.mocked(openMachine).mockRejectedValue(new Error(MISMATCH));

    startMachine(WANDA, notify);

    await expect(machineFor(WANDA.accountKey)).rejects.toThrow(MISMATCH);
    expect(deleteStore).toHaveBeenCalledTimes(1);
    expect(openMachine).toHaveBeenCalledTimes(2);
    expect(notify).toHaveBeenCalledExactlyOnceWith('failed');
  });

  it('leaves the account failed and the lock free when the second attempt fails', async () => {
    vi.mocked(openMachine).mockRejectedValue(new Error(MISMATCH));

    startMachine(WANDA, notify);

    await expect(machineFor(WANDA.accountKey)).rejects.toThrow(MISMATCH);
    expect(machineStateFor(WANDA.accountKey)).toBe('failed');
    expect(locks.held()).toStrictEqual([]);
  });

  it('is recognised by the message of the library error alone', () => {
    expect(isOtherDeviceStore(new Error(MISMATCH))).toBe(true);
    expect(isOtherDeviceStore(new Error('no wasm'))).toBe(false);
    expect(isOtherDeviceStore(MISMATCH)).toBe(false);
    expect(isOtherDeviceStore(null)).toBe(false);
  });
});
