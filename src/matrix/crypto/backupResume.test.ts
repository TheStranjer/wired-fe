/**
 * Tests for picking up a remembered key backup (WFE-397): the open machine of
 * the account is looked at, a machine that is not open is not. The machine
 * owner and the backup calls are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resumeBackup } from './backup';
import { resumeAccountBackup } from './backupTrigger';
import { machineFor, machineStateFor } from './machineOwner';

vi.mock(import('./backup'), () => ({
  backupStatus: vi.fn(),
  onBackupChange: vi.fn(),
  queueBackup: vi.fn(),
  resumeBackup: vi.fn(),
}));
vi.mock(import('./machineOwner'), () => ({ machineFor: vi.fn(), machineStateFor: vi.fn() }));

const MACHINE = { id: 'machine' } as never;

describe(resumeAccountBackup, () => {
  beforeEach(() => {
    vi.mocked(machineStateFor).mockReset().mockReturnValue('open');
    vi.mocked(machineFor).mockReset().mockResolvedValue(MACHINE);
    vi.mocked(resumeBackup).mockReset().mockResolvedValue(undefined);
  });

  it('looks at the backup of the open machine of the account', async () => {
    await resumeAccountBackup('acct');

    expect(resumeBackup).toHaveBeenCalledExactlyOnceWith('acct', MACHINE);
  });

  it('does nothing while the machine is not open', async () => {
    vi.mocked(machineStateFor).mockReturnValue('opening');

    await resumeAccountBackup('acct');

    expect(resumeBackup).not.toHaveBeenCalled();
  });
});
