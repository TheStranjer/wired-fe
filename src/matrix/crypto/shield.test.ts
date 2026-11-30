/**
 * Tests for the shield mapping (WFE-401): the library's colour and code of a
 * decrypted event's sender become the event's `{ shield, reason }` trust, for
 * every state the library has (verified, unverified identity, unsigned device,
 * unknown device, authenticity not guaranteed, and the rest). The machine and
 * the library module are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { decryptEvent } from './decrypt';
import { CRYPTO, clearText, encrypted, fakeMachine } from './decryptFakes';
import { loadCrypto } from '../../crypto/load';
import type { EventTrust } from '../../state/matrixTimelineTypes';

vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));

const { ShieldColor: COLOR, ShieldStateCode: CODE } = CRYPTO;

/** What the fake machine says of the sender of `$e` ({@link color}, {@link code}), as the decrypted event's trust. */
async function trustOf(color: number, code?: number): Promise<EventTrust | undefined> {
  const fake = fakeMachine();
  fake.outcomes.set('$e', { ...clearText('hi'), color, ...(code === undefined ? {} : { code }) });

  return (await decryptEvent(fake.machine, '!r:x', encrypted('$e'))).trust;
}

describe('the trust of a decrypted event', () => {
  beforeEach(() => {
    vi.mocked(loadCrypto)
      .mockReset()
      .mockResolvedValue(CRYPTO as never);
  });

  it('has no shield for a verified device', async () => {
    await expect(trustOf(COLOR.None)).resolves.toStrictEqual({ shield: 'none', reason: null });
  });

  it.each([
    ['a key that cannot be vouched for', COLOR.Grey, CODE.AuthenticityNotGuaranteed],
    ['an unverified identity that is not yours to trust', COLOR.Grey, CODE.UnverifiedIdentity],
    ['an unknown device', COLOR.Grey, CODE.UnknownDevice],
  ])('is grey for %s', async (_name, color, code) => {
    await expect(trustOf(color, code)).resolves.toMatchObject({ shield: 'grey' });
  });

  it.each([
    ['a device its verified owner did not sign', CODE.UnsignedDevice],
    ['an unknown or deleted device', CODE.UnknownDevice],
  ])('is red for %s', async (_name, code) => {
    await expect(trustOf(COLOR.Red, code)).resolves.toMatchObject({ shield: 'red' });
  });

  it.each([
    [CODE.AuthenticityNotGuaranteed, 'authenticity_not_guaranteed'],
    [CODE.UnknownDevice, 'unknown_device'],
    [CODE.UnsignedDevice, 'unsigned_device'],
    [CODE.UnverifiedIdentity, 'unverified_identity'],
    [CODE.VerificationViolation, 'verification_violation'],
    [CODE.MismatchedSender, 'mismatched_sender'],
    [undefined, 'other'],
    [99, 'other'],
  ])('names the reason of the code %s as %s', async (code, reason) => {
    await expect(trustOf(COLOR.Red, code)).resolves.toStrictEqual({ shield: 'red', reason });
  });
});
