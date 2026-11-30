/**
 * Tests for setting recovery up by account key (WFE-392): the machine is found
 * through its owner, and a missing session, a machine that is not open or one
 * that failed to open answer null without setting anything up.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { machineFor, machineStateFor } from './machineOwner';
import { setUpRecovery } from './recovery';
import { startRecovery } from './recoveryStart';
import { SESSION } from '../../test/crossSigningFakes';

vi.mock(import('./machineOwner'), () => ({ machineFor: vi.fn(), machineStateFor: vi.fn() }));
vi.mock(import('./recovery'), () => ({ setUpRecovery: vi.fn() }));

const MACHINE = { id: 'machine' } as never;

describe(startRecovery, () => {
  beforeEach(() => {
    vi.mocked(machineStateFor).mockReset().mockReturnValue('open');
    vi.mocked(machineFor).mockReset().mockResolvedValue(MACHINE);
    vi.mocked(setUpRecovery).mockReset().mockResolvedValue('KEY');
  });

  it('sets recovery up on the open machine of the account', async () => {
    await expect(startRecovery('acct', SESSION, '@a:b')).resolves.toBe('KEY');

    expect(setUpRecovery).toHaveBeenCalledExactlyOnceWith({
      accountKey: 'acct',
      userId: '@a:b',
      machine: MACHINE,
      session: SESSION,
    });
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
  });
});
