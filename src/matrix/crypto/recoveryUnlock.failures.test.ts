// @vitest-environment node
/**
 * Tests for the ways restoring a device from the recovery key can fail
 * (WFE-396): secrets encrypted under another key, no secret storage, account
 * data that is missing or unreadable, a machine that ends up without all the
 * keys, throws or does not know this device, a signature upload that does not
 * go through, none of which touches the state, and the key's bytes zeroed
 * whether it worked or not.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { crossSigningState } from './crossSigningStore';
import { processOutgoing } from './outgoing';
import { sendRequest } from './outgoingSenders';
import { KEY_ID, resetFakes, serve, storage, unlock } from './recoveryUnlockFixtures';
import { getAccountData } from '../../api/matrix/accountData';
import { encodeRecoveryKey } from '../../crypto/recoveryKey';
import { generateSecretKey } from '../../crypto/secretStorage';
import { ANSWER, FAILED, FakeUserId, SIGNATURES } from '../../test/crossSigningFakes';
import { restoring } from '../../test/recoveryUnlockFakes';

vi.mock(import('../../api/matrix/accountData'), () => ({
  getAccountData: vi.fn(),
  setAccountData: vi.fn(),
}));
vi.mock(import('./outgoing'), () => ({ processOutgoing: vi.fn() }));
vi.mock(import('./outgoingSenders'), () => ({ sendRequest: vi.fn() }));
vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));

describe('failing to unlock with the recovery key', () => {
  const key = generateSecretKey();
  const recoveryKey = encodeRecoveryKey(key);

  beforeEach(() => {
    resetFakes({ sent: ANSWER, userId: FakeUserId });
  });

  it('reports a wrong key when the secrets were encrypted under another key', async () => {
    serve(await storage(key, generateSecretKey()));

    await expect(unlock(restoring(), recoveryKey)).resolves.toBe('wrongKey');
  });

  it('reports no secret storage', async () => {
    serve({});

    await expect(unlock(restoring(), recoveryKey)).resolves.toBe('noStorage');
  });

  it('fails when the default key cannot be read', async () => {
    vi.mocked(getAccountData).mockResolvedValue({
      ok: false,
      error: { kind: 'network', message: 'down' },
    });

    await expect(unlock(restoring(), recoveryKey)).resolves.toBe('failed');
  });

  it('fails without the key description', async () => {
    const store = await storage(key);
    Reflect.deleteProperty(store, `m.secret_storage.key.${KEY_ID}`);
    serve(store);

    await expect(unlock(restoring(), recoveryKey)).resolves.toBe('failed');
  });

  it('fails without one of the secrets', async () => {
    const store = await storage(key);
    Reflect.deleteProperty(store, 'm.cross_signing.user_signing');
    serve(store);

    await expect(unlock(restoring(), recoveryKey)).resolves.toBe('failed');
  });

  it('fails when the machine does not end up with all three keys', async () => {
    serve(await storage(key));

    await expect(unlock(restoring(SIGNATURES, false), recoveryKey)).resolves.toBe('failed');

    expect(sendRequest).not.toHaveBeenCalled();
    expect(crossSigningState('acct')).toBe('needsVerification');
  });

  it('fails when the machine does not know this device', async () => {
    serve(await storage(key));
    const made = restoring();
    made.fake['getDevice']?.mockResolvedValue(undefined);

    await expect(unlock(made, recoveryKey)).resolves.toBe('failed');
  });

  it('fails when the signature upload does not go through', async () => {
    serve(await storage(key));
    vi.mocked(sendRequest).mockResolvedValue(FAILED);

    await expect(unlock(restoring(), recoveryKey)).resolves.toBe('failed');

    expect(processOutgoing).not.toHaveBeenCalled();
    expect(crossSigningState('acct')).toBe('needsVerification');
  });

  it('fails when the signature upload has no sender', async () => {
    serve(await storage(key));
    vi.mocked(sendRequest).mockResolvedValue(null);

    await expect(unlock(restoring(), recoveryKey)).resolves.toBe('failed');
  });

  it('fails instead of rejecting when the machine throws', async () => {
    serve(await storage(key));
    const made = restoring();
    made.fake['importCrossSigningKeys']?.mockRejectedValue(new Error('mismatch'));

    await expect(unlock(made, recoveryKey)).resolves.toBe('failed');
  });

  it('zeroes the key it held, whether it worked or not', async () => {
    const fill = vi.spyOn(Uint8Array.prototype, 'fill');
    serve(await storage(key));

    await unlock(restoring(), recoveryKey);
    await unlock(restoring(), encodeRecoveryKey(generateSecretKey()));
    const held = (fill.mock.contexts as Uint8Array[]).filter((each) => each.length === key.length);
    fill.mockRestore();

    expect(held).toHaveLength(2);
    expect(new Set(held.flatMap((each) => [...each]))).toStrictEqual(new Set([0]));
  });
});
