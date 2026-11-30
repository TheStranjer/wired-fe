/**
 * Tests for the app's crypto step: its sending trigger is the account's
 * outgoing run, and a failure says so in the status window. The step itself
 * and the outgoing trigger are faked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resumeAccountBackup } from './backupTrigger';
import { ensureCrossSigning } from './crossSigningTrigger';
import { triggerOutgoing } from './outgoingTrigger';
import { type CryptoStep, cryptoStep } from './syncStep';
import { syncCryptoStep } from './syncTrigger';
import type { SyncResponse } from '../../api/schemas/matrix/sync';
import { matrixSetup } from '../../test/matrixSession';
import { statusLines } from '../../test/refreshHarness';

vi.mock(import('./outgoingTrigger'), () => ({ triggerOutgoing: vi.fn() }));
vi.mock(import('./backupTrigger'), () => ({
  resumeAccountBackup: vi.fn(),
  startBackup: vi.fn(),
}));
vi.mock(import('./syncStep'), () => ({ cryptoStep: vi.fn() }));
vi.mock(import('./crossSigningTrigger'), () => ({
  ensureCrossSigning: vi.fn(),
  startCrossSigningLines: vi.fn(),
}));

/** The hooks {@link syncCryptoStep} gave the step. */
function hooksGiven(): Parameters<typeof cryptoStep>[0] {
  const hooks = vi.mocked(cryptoStep).mock.calls[0]?.[0];
  if (hooks === undefined) {
    throw new Error('no step');
  }
  return hooks;
}

describe(syncCryptoStep, () => {
  beforeEach(() => {
    vi.mocked(cryptoStep).mockReset();
    vi.mocked(triggerOutgoing).mockReset().mockResolvedValue(undefined);
  });

  it('sets up cross-signing of the account once its step is done', async () => {
    const { deps, key } = matrixSetup();
    const step = vi.fn<CryptoStep>().mockResolvedValue(undefined);
    vi.mocked(cryptoStep).mockReturnValue(step);
    vi.mocked(ensureCrossSigning).mockReset().mockResolvedValue(undefined);
    const response = {} as SyncResponse;

    await syncCryptoStep(deps)(key, response);

    expect(step).toHaveBeenCalledExactlyOnceWith(key, response);
    expect(ensureCrossSigning).toHaveBeenCalledExactlyOnceWith(deps, key);
  });

  it('picks up the key backup of the account once its step is done', async () => {
    const { deps, key } = matrixSetup();
    vi.mocked(cryptoStep).mockReturnValue(vi.fn<CryptoStep>().mockResolvedValue(undefined));
    vi.mocked(ensureCrossSigning).mockReset().mockResolvedValue(undefined);
    vi.mocked(resumeAccountBackup).mockReset().mockResolvedValue(undefined);

    await syncCryptoStep(deps)(key, {} as SyncResponse);

    expect(resumeAccountBackup).toHaveBeenCalledExactlyOnceWith(key);
  });

  it('triggers the outgoing run of the account', async () => {
    const { deps, key } = matrixSetup();
    syncCryptoStep(deps);

    await hooksGiven().trigger(key);

    expect(triggerOutgoing).toHaveBeenCalledExactlyOnceWith(deps, key);
  });

  it('says in the status window which section failed', () => {
    const { deps, key, actions } = matrixSetup();
    syncCryptoStep(deps);

    hooksGiven().report(key, { kind: 'device_lists', message: 'Error: bad' });

    expect(statusLines(actions)).toStrictEqual([
      'Encryption data (device_lists) from the sync of @lain@wired.example could not be used: Error: bad',
    ]);
  });

  it('names the account key when the account is gone', () => {
    const { deps, actions } = matrixSetup();
    syncCryptoStep(deps);

    hooksGiven().report('gone', { kind: 'machine', message: 'x' });

    expect(statusLines(actions)).toStrictEqual([
      'Encryption data (machine) from the sync of @gone could not be used: x',
    ]);
  });
});
