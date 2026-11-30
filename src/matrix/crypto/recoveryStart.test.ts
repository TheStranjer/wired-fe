/**
 * Tests for setting recovery up, and unlocking it, by account key (WFE-392,
 * WFE-396): the machine is found through its owner, and a missing session, a
 * machine that is not open or one that failed to open answer null (or
 * `failed` for an unlock) without setting anything up. A recovery that stands
 * sets the key backup up with its secret-storage key (WFE-397).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ensureBackup } from './backup';
import { machineFor, machineStateFor } from './machineOwner';
import { setUpRecovery } from './recovery';
import { startRecovery, startUnlock } from './recoveryStart';
import { unlockWithRecoveryKey } from './recoveryUnlock';
import { encodeRecoveryKey } from '../../crypto/recoveryKey';
import { SESSION } from '../../test/crossSigningFakes';

vi.mock(import('./backup'), () => ({ ensureBackup: vi.fn() }));
vi.mock(import('./machineOwner'), () => ({ machineFor: vi.fn(), machineStateFor: vi.fn() }));
vi.mock(import('./recovery'), () => ({ setUpRecovery: vi.fn() }));
vi.mock(import('./recoveryUnlock'), () => ({ unlockWithRecoveryKey: vi.fn() }));

const MACHINE = { id: 'machine' } as never;
const SECRET = new Uint8Array(32).fill(7);
const KEY = encodeRecoveryKey(SECRET);

describe(startRecovery, () => {
  beforeEach(() => {
    vi.mocked(machineStateFor).mockReset().mockReturnValue('open');
    vi.mocked(machineFor).mockReset().mockResolvedValue(MACHINE);
    vi.mocked(setUpRecovery).mockReset().mockResolvedValue(KEY);
    vi.mocked(ensureBackup).mockReset().mockResolvedValue('enabled');
  });

  it('sets recovery up on the open machine of the account', async () => {
    await expect(startRecovery('acct', SESSION, '@a:b')).resolves.toBe(KEY);

    expect(setUpRecovery).toHaveBeenCalledExactlyOnceWith({
      accountKey: 'acct',
      userId: '@a:b',
      machine: MACHINE,
      session: SESSION,
    });
  });

  it('sets the key backup up with the secret-storage key of the recovery key', async () => {
    await startRecovery('acct', SESSION, '@a:b');

    expect(ensureBackup).toHaveBeenCalledExactlyOnceWith(
      { accountKey: 'acct', userId: '@a:b', machine: MACHINE, session: SESSION },
      SECRET,
    );
  });

  it('sets no backup up when the recovery key cannot be read back', async () => {
    vi.mocked(setUpRecovery).mockResolvedValue('not a key');

    await expect(startRecovery('acct', SESSION, '@a:b')).resolves.toBe('not a key');

    expect(ensureBackup).not.toHaveBeenCalled();
  });

  it('answers null with no session', async () => {
    await expect(startRecovery('acct', null, '@a:b')).resolves.toBeNull();

    expect(setUpRecovery).not.toHaveBeenCalled();
  });

  it('answers null when the machine is not open', async () => {
    vi.mocked(machineStateFor).mockReturnValue('opening');

    await expect(startRecovery('acct', SESSION, '@a:b')).resolves.toBeNull();

    expect(setUpRecovery).not.toHaveBeenCalled();
  });

  it('answers null when the machine failed to open', async () => {
    vi.mocked(machineFor).mockRejectedValue(new Error('no store'));

    await expect(startRecovery('acct', SESSION, '@a:b')).resolves.toBeNull();

    expect(setUpRecovery).not.toHaveBeenCalled();
  });

  it('answers null when the setup throws', async () => {
    vi.mocked(setUpRecovery).mockRejectedValue(new Error('boom'));

    await expect(startRecovery('acct', SESSION, '@a:b')).resolves.toBeNull();
    expect(ensureBackup).not.toHaveBeenCalled();
  });
});

describe(startUnlock, () => {
  const USER = { userId: '@a:b', text: 'the key' };

  beforeEach(() => {
    vi.mocked(machineStateFor).mockReset().mockReturnValue('open');
    vi.mocked(machineFor).mockReset().mockResolvedValue(MACHINE);
    vi.mocked(unlockWithRecoveryKey).mockReset().mockResolvedValue('unlocked');
    vi.mocked(ensureBackup).mockReset().mockResolvedValue('enabled');
  });

  it('sets the key backup up once the unlock worked, then zeroes the key', async () => {
    await startUnlock('acct', SESSION, { userId: '@a:b', text: KEY });

    expect(ensureBackup).toHaveBeenCalledExactlyOnceWith(
      { accountKey: 'acct', userId: '@a:b', machine: MACHINE, session: SESSION },
      new Uint8Array(32).fill(0),
    );
  });

  it('sets no backup up when the unlock did not work', async () => {
    vi.mocked(unlockWithRecoveryKey).mockResolvedValue('wrongKey');

    await expect(startUnlock('acct', SESSION, { userId: '@a:b', text: KEY })).resolves.toBe(
      'wrongKey',
    );

    expect(ensureBackup).not.toHaveBeenCalled();
  });

  it('sets no backup up when the key text cannot be read back', async () => {
    await startUnlock('acct', SESSION, USER);

    expect(ensureBackup).not.toHaveBeenCalled();
  });

  it('unlocks with the key on the open machine of the account', async () => {
    await expect(startUnlock('acct', SESSION, USER)).resolves.toBe('unlocked');

    expect(unlockWithRecoveryKey).toHaveBeenCalledExactlyOnceWith(
      { accountKey: 'acct', userId: '@a:b', machine: MACHINE, session: SESSION },
      'the key',
    );
  });

  it('fails with no session', async () => {
    await expect(startUnlock('acct', null, USER)).resolves.toBe('failed');

    expect(unlockWithRecoveryKey).not.toHaveBeenCalled();
  });

  it('fails when the machine is not open', async () => {
    vi.mocked(machineStateFor).mockReturnValue('lockedElsewhere');

    await expect(startUnlock('acct', SESSION, USER)).resolves.toBe('failed');

    expect(unlockWithRecoveryKey).not.toHaveBeenCalled();
  });
});
