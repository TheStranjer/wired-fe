// @vitest-environment node
/**
 * Tests for restoring a device from the recovery key (WFE-396): the full
 * success (the three seeds imported in order, the device signed and the
 * signature uploaded, the outgoing queue drained, the state `ready`, the
 * listeners told), the decode error and the wrong key. The failures on the way
 * are in ./recoveryUnlock.failures.test.ts. The account data and the machine
 * are fakes; the secret storage crypto is real.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { crossSigningState, setCrossSigningState } from './crossSigningStore';
import { processOutgoing } from './outgoing';
import { sendRequest } from './outgoingSenders';
import { onRecoveryUnlocked } from './recoveryUnlocked';
import { USER, resetFakes, serve, storage, unlock } from './recoveryUnlockFixtures';
import { getAccountData } from '../../api/matrix/accountData';
import { encodeRecoveryKey } from '../../crypto/recoveryKey';
import { generateSecretKey } from '../../crypto/secretStorage';
import { ANSWER, FakeUserId, SESSION, SIGNATURES } from '../../test/crossSigningFakes';
import { restoring } from '../../test/recoveryUnlockFakes';

vi.mock(import('../../api/matrix/accountData'), () => ({
  getAccountData: vi.fn(),
  setAccountData: vi.fn(),
}));
vi.mock(import('./outgoing'), () => ({ processOutgoing: vi.fn() }));
vi.mock(import('./outgoingSenders'), () => ({ sendRequest: vi.fn() }));
vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));

describe('unlocking with the recovery key', () => {
  const key = generateSecretKey();
  const recoveryKey = encodeRecoveryKey(key);

  beforeEach(() => {
    resetFakes({ sent: ANSWER, userId: FakeUserId });
  });

  it('imports the seeds in order and looks for this device', async () => {
    serve(await storage(key));
    const made = restoring();

    await expect(unlock(made, recoveryKey)).resolves.toBe('unlocked');

    expect(made.fake['importCrossSigningKeys']).toHaveBeenCalledExactlyOnceWith(
      'bWFzdGVy',
      'c2VsZg',
      'dXNlcg',
    );
    expect(made.fake['getDevice']).toHaveBeenCalledExactlyOnceWith(new FakeUserId(USER), 'DEVICE');
  });

  it('uploads the signature of the device and drains the outgoing queue', async () => {
    serve(await storage(key));
    const made = restoring();

    await unlock(made, recoveryKey);

    expect(sendRequest).toHaveBeenCalledExactlyOnceWith(SESSION, SIGNATURES);
    expect(made.fake['markRequestAsSent']).toHaveBeenCalledExactlyOnceWith(
      's',
      4,
      ANSWER.value.body,
    );
    expect(processOutgoing).toHaveBeenCalledExactlyOnceWith(
      made.machine,
      SESSION,
      expect.any(Function),
    );
  });

  it('accepts the key as the reader pastes it, in groups and in a hurry', async () => {
    serve(await storage(key));

    await expect(unlock(restoring(), `  ${recoveryKey}\n`)).resolves.toBe('unlocked');
  });

  it('turns the state ready and tells the listeners of that account only', async () => {
    serve(await storage(key));
    const here = vi.fn();
    const elsewhere = vi.fn();
    const stopHere = onRecoveryUnlocked('acct', here);
    const stopOther = onRecoveryUnlocked('other', elsewhere);

    await unlock(restoring(), recoveryKey);

    expect(crossSigningState('acct')).toBe('ready');
    expect(here).toHaveBeenCalledExactlyOnceWith();
    expect(elsewhere).not.toHaveBeenCalled();

    stopHere();
    stopOther();
  });

  it('turns the state ready for an account nobody listens for', async () => {
    serve(await storage(key));
    setCrossSigningState('solo', 'needsVerification');

    await expect(unlock(restoring(), recoveryKey, 'solo')).resolves.toBe('unlocked');

    expect(crossSigningState('solo')).toBe('ready');
  });

  it('does not tell a listener that stopped, and a listener that throws stops no other', async () => {
    serve(await storage(key));
    const broken = vi.fn(() => {
      throw new Error('boom');
    });
    const after = vi.fn();
    const stopped = vi.fn();
    onRecoveryUnlocked('acct', stopped)();
    const stopBroken = onRecoveryUnlocked('acct', broken);
    const stopAfter = onRecoveryUnlocked('acct', after);

    await unlock(restoring(), recoveryKey);

    expect(stopped).not.toHaveBeenCalled();
    expect(broken).toHaveBeenCalledExactlyOnceWith();
    expect(after).toHaveBeenCalledExactlyOnceWith();

    stopBroken();
    stopAfter();
  });

  it('does not mark a signature upload that has no id', async () => {
    serve(await storage(key));
    const made = restoring({ type: 4, body: '{ "sigs" : 1 }' });

    await expect(unlock(made, recoveryKey)).resolves.toBe('unlocked');

    expect(made.fake['markRequestAsSent']).not.toHaveBeenCalled();
  });

  it('reports a bad format and reads nothing', async () => {
    const made = restoring();

    await expect(unlock(made, 'not a recovery key')).resolves.toBe('badFormat');

    expect(getAccountData).not.toHaveBeenCalled();
    expect(made.fake['importCrossSigningKeys']).not.toHaveBeenCalled();
  });

  it('reports a bad parity as a bad format', async () => {
    const flipped = recoveryKey.endsWith('1') ? '2' : '1';
    const damaged = `${recoveryKey.slice(0, -1)}${flipped}`;

    await expect(unlock(restoring(), damaged)).resolves.toBe('badFormat');

    expect(getAccountData).not.toHaveBeenCalled();
  });

  it('reports a wrong key and imports nothing', async () => {
    serve(await storage(key));
    const made = restoring();

    await expect(unlock(made, encodeRecoveryKey(generateSecretKey()))).resolves.toBe('wrongKey');

    expect(made.fake['importCrossSigningKeys']).not.toHaveBeenCalled();
    expect(crossSigningState('acct')).toBe('needsVerification');
  });
});
