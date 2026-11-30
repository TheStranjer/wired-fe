// @vitest-environment node
/**
 * Tests for creating a key backup (WFE-397): the new key goes into secret
 * storage first, then a version signed by the device is created, then the
 * machine is enabled; and the ways that ends in an error. The machine, the
 * calls and the library module are fakes; the encryption is real.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { backupStatus } from './backup';
import { DOWN, KEY_ID, PRIVATE, PUBLIC, SIGNATURES, backupMachine, raw } from './backupFakes';
import { SECRET_KEY, resetBackupMocks, run } from './backupTestKit';
import { setAccountData } from '../../api/matrix/accountData';
import { createBackupVersion } from '../../api/matrix/keyBackup';
import { decryptSecret } from '../../crypto/secretStorage';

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

describe('creating a key backup', () => {
  beforeEach(resetBackupMocks);

  describe('when the server has no backup', () => {
    it('stores the new key in secret storage', async () => {
      await run(backupMachine());

      const update = vi.mocked(setAccountData).mock.calls[0]?.[1];
      const secret = (update?.content['encrypted'] as Record<string, never> | undefined)?.[KEY_ID];

      expect(update?.type).toBe('m.megolm_backup.v1');
      await expect(decryptSecret(SECRET_KEY, 'm.megolm_backup.v1', secret as never)).resolves.toBe(
        PRIVATE,
      );
    });

    it('creates a version whose auth_data the machine signed', async () => {
      const made = backupMachine();

      await run(made);

      const body = JSON.parse(vi.mocked(createBackupVersion).mock.calls[0]?.[1] ?? '') as unknown;

      expect(made.fake['sign']).toHaveBeenCalledExactlyOnceWith(`{"public_key":"${PUBLIC}"}`);
      expect(body).toStrictEqual({
        algorithm: 'm.megolm_backup.v1.curve25519-aes-sha2',
        auth_data: { public_key: PUBLIC, signatures: SIGNATURES },
      });
    });

    it('enables the machine with the new version', async () => {
      const made = backupMachine();

      const [accountKey, status] = await run(made);

      expect(made.fake['saveBackupDecryptionKey']).toHaveBeenCalledWith(expect.anything(), '7');
      expect(made.fake['enableBackupV1']).toHaveBeenCalledExactlyOnceWith(PUBLIC, '7');
      expect([status, backupStatus(accountKey)]).toStrictEqual(['enabled', 'enabled']);
    });

    it('stores the key before it creates the version', async () => {
      await run(backupMachine());

      const stored = vi.mocked(setAccountData).mock.invocationCallOrder[0] ?? 0;
      const created = vi.mocked(createBackupVersion).mock.invocationCallOrder[0] ?? 0;

      expect(stored).toBeLessThan(created);
    });

    it('is an error when secret storage refuses the key, and creates nothing', async () => {
      vi.mocked(setAccountData).mockResolvedValue(DOWN);

      const [, status] = await run(backupMachine());

      expect(status).toBe('error');
      expect(createBackupVersion).not.toHaveBeenCalled();
    });

    it('is an error when the server refuses the version', async () => {
      vi.mocked(createBackupVersion).mockResolvedValue(DOWN);
      const made = backupMachine();

      const [, status] = await run(made);

      expect(status).toBe('error');
      expect(made.fake['enableBackupV1']).not.toHaveBeenCalled();
    });

    it('is an error when the answer names no version', async () => {
      vi.mocked(createBackupVersion).mockResolvedValue(raw({}));

      const [, status] = await run(backupMachine());

      expect(status).toBe('error');
    });
  });
});
