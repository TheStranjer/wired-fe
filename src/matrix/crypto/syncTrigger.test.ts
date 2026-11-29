/**
 * Tests for the app's crypto step: its sending trigger is the account's
 * outgoing run, and a failure says so in the status window. The step itself
 * and the outgoing trigger are faked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { triggerOutgoing } from './outgoingTrigger';
import { cryptoStep } from './syncStep';
import { syncCryptoStep } from './syncTrigger';
import { matrixSetup } from '../../test/matrixSession';
import { statusLines } from '../../test/refreshHarness';

vi.mock(import('./outgoingTrigger'), () => ({ triggerOutgoing: vi.fn() }));
vi.mock(import('./syncStep'), () => ({ cryptoStep: vi.fn() }));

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
