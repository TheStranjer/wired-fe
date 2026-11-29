/**
 * Tests for the owner of the Olm machines: opening under the Web Lock, the
 * lock held in another tab, closing on sign-out, and a store of its own per
 * account. The library module and `navigator.locks` are faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  machineFor,
  machineStateFor,
  startMachine,
  startedKeys,
  stopMachine,
} from './machineOwner';
import { closeMachine, deleteStore, openMachine } from '../../crypto/machine';
import { hashString } from '../../lib/hashString';
import { type FakeLocks, installFakeLocks, removeFakeLocks } from '../../test/fakeLocks';

vi.mock(import('../../crypto/machine'), () => ({
  openMachine: vi.fn(),
  closeMachine: vi.fn(),
  deleteStore: vi.fn(),
}));

const LAIN = {
  accountKey: 'https://wired.example#1',
  userId: '@lain:wired.example',
  deviceId: 'ABCDEFGHIJ',
};
const ALICE = {
  accountKey: 'https://wired.example#2',
  userId: '@alice:wired.example',
  deviceId: 'KLMNOPQRST',
};

/** A machine the fake library hands out. */
type Machine = Awaited<ReturnType<typeof openMachine>>;

/** A distinct stand-in for an open machine. */
function fakeMachine(): Machine {
  return { close: vi.fn() } as never;
}

describe('the machine owner', () => {
  let locks: FakeLocks;
  const notify = vi.fn<(state: string) => void>();

  beforeEach(() => {
    locks = installFakeLocks();
    notify.mockReset();
    vi.mocked(openMachine).mockReset();
    vi.mocked(openMachine).mockImplementation(async () => await Promise.resolve(fakeMachine()));
    vi.mocked(closeMachine).mockReset();
    vi.mocked(deleteStore).mockReset();
  });

  afterEach(async () => {
    await Promise.all(startedKeys().map(stopMachine));
    removeFakeLocks();
  });

  it('takes the lock, opens the machine in a store named by the hash of the key, and holds the lock', async () => {
    startMachine(LAIN, notify);
    const machine = await machineFor(LAIN.accountKey);

    expect(machine).toBeDefined();
    expect(openMachine).toHaveBeenCalledExactlyOnceWith({
      userId: LAIN.userId,
      deviceId: LAIN.deviceId,
      storeName: `wired-crypto-${hashString(LAIN.accountKey)}`,
    });
    expect(locks.held()).toStrictEqual([`wired-crypto-${LAIN.accountKey}`]);
    expect(machineStateFor(LAIN.accountKey)).toBe('open');
    expect(notify).toHaveBeenCalledExactlyOnceWith('open');
  });

  it('does not open a second machine for an account that is already open', async () => {
    startMachine(LAIN, notify);
    await machineFor(LAIN.accountKey);

    startMachine(LAIN, notify);

    expect(openMachine).toHaveBeenCalledTimes(1);
    expect(locks.requested).toHaveLength(1);
  });

  it('does not open when another tab holds the lock, and says so', async () => {
    locks.hold(`wired-crypto-${LAIN.accountKey}`);

    startMachine(LAIN, notify);
    const pending = machineFor(LAIN.accountKey);

    await expect(pending).rejects.toThrow('wired-crypto-');
    expect(openMachine).not.toHaveBeenCalled();
    expect(machineStateFor(LAIN.accountKey)).toBe('lockedElsewhere');
    expect(machineFor(LAIN.accountKey)).toBeNull();
    expect(notify).toHaveBeenCalledExactlyOnceWith('lockedElsewhere');
  });

  it('opens on a later start once the other tab let go', async () => {
    const letGo = locks.hold(`wired-crypto-${LAIN.accountKey}`);
    startMachine(LAIN, notify);

    await expect(machineFor(LAIN.accountKey)).rejects.toThrow('wired-crypto-');

    letGo();

    startMachine(LAIN, notify);
    await machineFor(LAIN.accountKey);

    expect(machineStateFor(LAIN.accountKey)).toBe('open');
    expect(notify).toHaveBeenLastCalledWith('open');
  });

  it('closes the machine and releases the lock on sign-out', async () => {
    startMachine(LAIN, notify);
    const machine = await machineFor(LAIN.accountKey);

    await stopMachine(LAIN.accountKey);

    expect(closeMachine).toHaveBeenCalledExactlyOnceWith(machine);
    expect(locks.held()).toStrictEqual([]);
    expect(machineFor(LAIN.accountKey)).toBeNull();
    expect(machineStateFor(LAIN.accountKey)).toBeNull();
    expect(deleteStore).not.toHaveBeenCalled();
  });

  it('stops nothing for an account that was never started', async () => {
    await stopMachine(LAIN.accountKey);

    expect(closeMachine).not.toHaveBeenCalled();
  });

  it('gives a second account its own store and its own lock', async () => {
    startMachine(LAIN, notify);
    startMachine(ALICE, notify);
    await Promise.all([machineFor(LAIN.accountKey), machineFor(ALICE.accountKey)]);

    const stores = vi.mocked(openMachine).mock.calls.map(([options]) => options.storeName);

    expect(new Set(stores).size).toBe(2);
    expect(stores).toContain(`wired-crypto-${hashString(ALICE.accountKey)}`);
    expect(locks.held()).toHaveLength(2);
    expect(startedKeys()).toStrictEqual([LAIN.accountKey, ALICE.accountKey]);
  });
});
