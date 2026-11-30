// @vitest-environment node
/**
 * Tests for enabling the key backup the server already has (WFE-397): with the
 * key secret storage holds, `missingKey` when that key is not there or does not
 * fit, and an error for a version this client cannot use. The machine, the
 * calls and the library module are fakes; the encryption is real.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { backupStatus } from './backup';
import { KEY_ID, PRIVATE, PUBLIC, backupMachine, raw, versionAnswer } from './backupFakes';
import { holding, resetBackupMocks, run } from './backupTestKit';
import { getAccountData, setAccountData } from '../../api/matrix/accountData';
import { createBackupVersion, getBackupVersion } from '../../api/matrix/keyBackup';
import { encryptSecret, generateSecretKey } from '../../crypto/secretStorage';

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

describe('the key backup the server has', () => {
  beforeEach(() => {
    resetBackupMocks();
    vi.mocked(getBackupVersion).mockResolvedValue(versionAnswer('3', PUBLIC));
  });

  it('enables it with the key secret storage holds', async () => {
    await holding(PRIVATE);
    const made = backupMachine();

    const [accountKey, status] = await run(made);

    expect(made.fake['saveBackupDecryptionKey']).toHaveBeenCalledWith(expect.anything(), '3');
    expect(made.fake['enableBackupV1']).toHaveBeenCalledExactlyOnceWith(PUBLIC, '3');
    expect([status, backupStatus(accountKey)]).toStrictEqual(['enabled', 'enabled']);
    expect(createBackupVersion).not.toHaveBeenCalled();
    expect(setAccountData).not.toHaveBeenCalled();
  });

  it('is missingKey when secret storage holds no backup key', async () => {
    const made = backupMachine();

    const [accountKey, status] = await run(made);

    expect([status, backupStatus(accountKey)]).toStrictEqual(['missingKey', 'missingKey']);
    expect(made.fake['enableBackupV1']).not.toHaveBeenCalled();
  });

  it('is missingKey when the key is stored under another key id', async () => {
    await holding(PRIVATE, 'other');

    const [, status] = await run(backupMachine());

    expect(status).toBe('missingKey');
  });

  it('is missingKey when the stored key is for another version', async () => {
    await holding('SOMEONE-ELSE');

    const [, status] = await run(backupMachine());

    expect(status).toBe('missingKey');
  });

  it('is missingKey when the stored key is not a key', async () => {
    await holding('bad');

    const [, status] = await run(backupMachine());

    expect(status).toBe('missingKey');
  });

  it('is missingKey when the stored key is under another secret-storage key', async () => {
    const secret = await encryptSecret(generateSecretKey(), 'm.megolm_backup.v1', PRIVATE);
    vi.mocked(getAccountData).mockResolvedValue({
      ok: true,
      value: { encrypted: { [KEY_ID]: secret } },
    });

    const [, status] = await run(backupMachine());

    expect(status).toBe('missingKey');
  });

  it.each([
    ['no encrypted map', { other: 1 }],
    ['an encrypted map of nothing', { encrypted: 'x' }],
    ['a secret that is not an object', { encrypted: { [KEY_ID]: 'x' } }],
    ['a secret missing its parts', { encrypted: { [KEY_ID]: { iv: 'a', ciphertext: 'b' } } }],
  ])('is missingKey for %s', async (_name, value) => {
    vi.mocked(getAccountData).mockResolvedValue({ ok: true, value });

    const [, status] = await run(backupMachine());

    expect(status).toBe('missingKey');
  });

  it('is an error when the version is one this client cannot use', async () => {
    vi.mocked(getBackupVersion).mockResolvedValue(raw({ version: '3', algorithm: 'other' }));

    const [, status] = await run(backupMachine());

    expect(status).toBe('error');
  });

  it('is an error when the machine refuses the key', async () => {
    await holding(PRIVATE);

    const [, status] = await run(
      backupMachine({ enableBackupV1: vi.fn().mockRejectedValue(new Error('no')) }),
    );

    expect(status).toBe('error');
  });
});
