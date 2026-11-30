// @vitest-environment node
/**
 * Tests for the rest of the key backup (WFE-397): the setup that ends `off` or
 * in an error before it reaches the backup, resuming a backup the machine
 * remembers, and queuing an upload. The machine and the calls are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { backupStatus, queueBackup, resumeBackup } from './backup';
import { DOWN, backupMachine } from './backupFakes';
import { fresh, resetBackupMocks, run } from './backupTestKit';
import { recoveryStatus } from './recovery';
import { getBackupVersion } from '../../api/matrix/keyBackup';

vi.mock(import('../../api/matrix/accountData'), () => ({
  getAccountData: vi.fn(),
  setAccountData: vi.fn(),
}));
vi.mock(import('../../api/matrix/keyBackup'), () => ({
  getBackupVersion: vi.fn(),
  createBackupVersion: vi.fn(),
}));
vi.mock(import('./recovery'), () => ({ recoveryStatus: vi.fn() }));
vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));

describe('setting the key backup up', () => {
  beforeEach(resetBackupMocks);

  it('is an error when the version cannot be read', async () => {
    vi.mocked(getBackupVersion).mockResolvedValue(DOWN);

    const [, status] = await run(backupMachine());

    expect(status).toBe('error');
  });

  it('stays off without secret storage', async () => {
    vi.mocked(recoveryStatus).mockResolvedValue({ kind: 'none' });

    const [accountKey, status] = await run(backupMachine());

    expect([status, backupStatus(accountKey)]).toStrictEqual(['off', 'off']);
    expect(getBackupVersion).not.toHaveBeenCalled();
  });

  it('is an error when secret storage cannot be read', async () => {
    vi.mocked(recoveryStatus).mockResolvedValue({ kind: 'error' });

    const [, status] = await run(backupMachine());

    expect(status).toBe('error');
  });
});

describe(resumeBackup, () => {
  it('turns the backup on for a machine that remembers one', async () => {
    const accountKey = fresh();
    const made = backupMachine({ isBackupEnabled: vi.fn().mockResolvedValue(true) });

    await resumeBackup(accountKey, made.machine);

    expect(backupStatus(accountKey)).toBe('enabled');
  });

  it('leaves it off for a machine that does not', async () => {
    const accountKey = fresh();

    await resumeBackup(accountKey, backupMachine().machine);

    expect(backupStatus(accountKey)).toBe('off');
  });

  it('leaves it off when the machine cannot say', async () => {
    const accountKey = fresh();
    const made = backupMachine({ isBackupEnabled: vi.fn().mockRejectedValue(new Error('x')) });

    await resumeBackup(accountKey, made.machine);

    expect(backupStatus(accountKey)).toBe('off');
  });

  it('asks a machine only once', async () => {
    const made = backupMachine();

    await resumeBackup(fresh(), made.machine);
    await resumeBackup(fresh(), made.machine);

    expect(made.fake['isBackupEnabled']).toHaveBeenCalledExactlyOnceWith();
  });
});

describe(queueBackup, () => {
  it('has the machine encrypt the room keys not yet backed up', async () => {
    const made = backupMachine();

    await expect(queueBackup(made.machine)).resolves.toBe(true);

    expect(made.fake['backupRoomKeys']).toHaveBeenCalledExactlyOnceWith();
  });

  it('answers false when the machine refuses', async () => {
    const made = backupMachine({ backupRoomKeys: vi.fn().mockRejectedValue(new Error('x')) });

    await expect(queueBackup(made.machine)).resolves.toBe(false);
  });
});
