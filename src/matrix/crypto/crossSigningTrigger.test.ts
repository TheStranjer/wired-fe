/**
 * Tests for the app's side of cross-signing (WFE-384): the setup runs only for
 * an account with an open machine and a Matrix session, with the account's
 * token, and each state change is said once in the status window, with the
 * account page when a reset is needed. The machines and the setup are faked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { setupCrossSigning } from './crossSigning';
import { setCrossSigningState } from './crossSigningStore';
import { ensureCrossSigning, startCrossSigningLines } from './crossSigningTrigger';
import { machineFor, machineStateFor } from './machineOwner';
import type { OlmMachine } from '../../crypto/machine';
import { IDENTITY, matrixSetup } from '../../test/matrixSession';
import { ORIGIN, statusLines } from '../../test/refreshHarness';

vi.mock(import('./machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('./crossSigning'), () => ({
  setupCrossSigning: vi.fn(),
  crossSigningState: vi.fn(),
  onCrossSigningChange: vi.fn(),
}));

const MACHINE = { close: vi.fn() } as unknown as OlmMachine;

describe(ensureCrossSigning, () => {
  beforeEach(() => {
    vi.mocked(machineFor).mockReset().mockResolvedValue(MACHINE);
    vi.mocked(machineStateFor).mockReset().mockReturnValue('open');
    vi.mocked(setupCrossSigning).mockReset().mockResolvedValue(undefined);
  });

  it('sets up the account with its machine, identity and token', async () => {
    const { deps, key } = matrixSetup();

    await ensureCrossSigning(deps, key);

    expect(setupCrossSigning).toHaveBeenCalledExactlyOnceWith({
      accountKey: key,
      userId: IDENTITY.userId,
      machine: MACHINE,
      session: { baseUrl: ORIGIN, token: 'token-1' },
    });
  });

  it('does nothing while the machine is not open', async () => {
    const { deps, key } = matrixSetup();
    vi.mocked(machineStateFor).mockReturnValue('opening');

    await ensureCrossSigning(deps, key);

    expect(setupCrossSigning).not.toHaveBeenCalled();
  });

  it('does nothing when the machine never opens', async () => {
    const { deps, key } = matrixSetup();
    vi.mocked(machineFor).mockRejectedValue(new Error('locked'));

    await ensureCrossSigning(deps, key);

    expect(setupCrossSigning).not.toHaveBeenCalled();
  });

  it('does nothing when the instance has lost Matrix', async () => {
    const { deps, key } = matrixSetup(false);

    await ensureCrossSigning(deps, key);

    expect(setupCrossSigning).not.toHaveBeenCalled();
  });
});

describe(startCrossSigningLines, () => {
  it('says each state change in the status window, with the account page for a reset', () => {
    const { deps, key, actions } = matrixSetup();
    setCrossSigningState(key, 'unknown');
    const stop = startCrossSigningLines(deps);

    setCrossSigningState(key, 'resetRequired');
    setCrossSigningState(key, 'resetRequired');
    setCrossSigningState(key, 'ready');
    stop();

    expect(statusLines(actions)).toStrictEqual([
      'The server already has cross-signing keys for @lain@wired.example; replacing them must be approved on your account page: https://wired.example/account',
      'Cross-signing is ready for @lain@wired.example',
    ]);
  });

  it('says nothing for the unknown state', () => {
    const { deps, key, actions } = matrixSetup();
    setCrossSigningState(key, 'ready');
    const stop = startCrossSigningLines(deps);

    setCrossSigningState(key, 'unknown');
    stop();

    expect(statusLines(actions)).toStrictEqual([]);
  });

  it('names the account key when the account is gone', () => {
    const { deps, actions } = matrixSetup();
    const stop = startCrossSigningLines(deps);

    setCrossSigningState('gone', 'error');
    stop();

    expect(statusLines(actions)).toStrictEqual(['Cross-signing could not be set up for @gone']);
  });

  it('stops saying anything once stopped', () => {
    const { deps, key, actions } = matrixSetup();
    setCrossSigningState(key, 'unknown');
    startCrossSigningLines(deps)();

    setCrossSigningState(key, 'needsVerification');

    expect(statusLines(actions)).toStrictEqual([]);
  });
});
