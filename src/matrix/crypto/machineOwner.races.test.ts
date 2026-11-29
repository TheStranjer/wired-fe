/**
 * Tests for the owner of the Olm machines when things go wrong or cross: a
 * machine that will not open, an account stopped while it opens or before it
 * has the lock, a start straight after a stop, and the explicit deletion of a
 * store. The library module and `navigator.locks` are faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  forgetCryptoStore,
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

  it('says the account failed when the machine will not open, and lets go of the lock', async () => {
    vi.mocked(openMachine).mockRejectedValueOnce(new Error('no wasm'));

    startMachine(LAIN, notify);

    await expect(machineFor(LAIN.accountKey)).rejects.toThrow('no wasm');

    expect(machineStateFor(LAIN.accountKey)).toBe('failed');
    expect(notify).toHaveBeenCalledExactlyOnceWith('failed');
    expect(machineFor(LAIN.accountKey)).toBeNull();
    expect(locks.held()).toStrictEqual([]);
  });

  it('tries again on a start after a failure', async () => {
    vi.mocked(openMachine).mockRejectedValueOnce(new Error('no wasm'));
    startMachine(LAIN, notify);

    await expect(machineFor(LAIN.accountKey)).rejects.toThrow('no wasm');

    startMachine(LAIN, notify);
    await machineFor(LAIN.accountKey);

    expect(machineStateFor(LAIN.accountKey)).toBe('open');
  });

  it('closes a machine that finished opening after its account was stopped, without a word', async () => {
    const gate = Promise.withResolvers<Machine>();
    const asked = Promise.withResolvers<undefined>();
    vi.mocked(openMachine).mockImplementationOnce(async () => {
      asked.resolve(undefined);
      return await gate.promise;
    });
    startMachine(LAIN, notify);
    const pending = machineFor(LAIN.accountKey);
    await asked.promise;

    const stopped = stopMachine(LAIN.accountKey);
    const machine = fakeMachine();
    gate.resolve(machine);
    await stopped;

    await expect(pending).resolves.toBe(machine);
    expect(closeMachine).toHaveBeenCalledExactlyOnceWith(machine);
    expect(notify).not.toHaveBeenCalled();
    expect(locks.held()).toStrictEqual([]);
  });

  it('opens nothing for an account stopped before it got the lock', async () => {
    startMachine(LAIN, notify);
    const pending = machineFor(LAIN.accountKey);

    await stopMachine(LAIN.accountKey);

    await expect(pending).rejects.toThrow('wired-crypto-');
    expect(openMachine).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });

  it('opens again at once after a stop, once the old lock is let go', async () => {
    startMachine(LAIN, notify);
    await machineFor(LAIN.accountKey);

    void stopMachine(LAIN.accountKey);
    startMachine(LAIN, notify);
    await machineFor(LAIN.accountKey);

    expect(machineStateFor(LAIN.accountKey)).toBe('open');
    expect(openMachine).toHaveBeenCalledTimes(2);
    expect(notify).not.toHaveBeenCalledWith('lockedElsewhere');
  });

  describe(forgetCryptoStore, () => {
    it('stops the machine and deletes its store', async () => {
      startMachine(LAIN, notify);
      const machine = await machineFor(LAIN.accountKey);

      const deleted = await forgetCryptoStore(LAIN.accountKey);

      expect(deleted).toBe(true);
      expect(closeMachine).toHaveBeenCalledExactlyOnceWith(machine);
      expect(deleteStore).toHaveBeenCalledExactlyOnceWith(
        `wired-crypto-${hashString(LAIN.accountKey)}`,
      );
      expect(locks.held()).toStrictEqual([]);
    });

    it('deletes the store of an account that was never started', async () => {
      const deleted = await forgetCryptoStore(ALICE.accountKey);

      expect(deleted).toBe(true);
      expect(deleteStore).toHaveBeenCalledExactlyOnceWith(
        `wired-crypto-${hashString(ALICE.accountKey)}`,
      );
    });

    it('leaves the store alone while another tab holds the lock', async () => {
      locks.hold(`wired-crypto-${LAIN.accountKey}`);

      const deleted = await forgetCryptoStore(LAIN.accountKey);

      expect(deleted).toBe(false);
      expect(deleteStore).not.toHaveBeenCalled();
    });
  });
});
