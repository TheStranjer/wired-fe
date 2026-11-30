/**
 * Tests for the cross-signing setup (WFE-384): the first bootstrap and upload,
 * a device that is ready, a new device that needs verification, and the
 * `uiaRequired` stop. The machine, the senders and the library loader are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { crossSigningState, setupCrossSigning } from './crossSigning';
import { sendRequest } from './outgoingSenders';
import { uploadDeviceSigning } from '../../api/matrix/crossSigning';
import { loadCrypto } from '../../crypto/load';
import {
  ANSWER,
  FAILED,
  FakeUserId,
  KEYS,
  QUERY,
  SESSION,
  SIGNATURES,
  SIGNING,
  UIA,
  UPLOADED,
  type FakeCrossSigningMachine,
  machine,
} from '../../test/crossSigningFakes';

vi.mock(import('./outgoingSenders'), () => ({ sendRequest: vi.fn() }));
vi.mock(import('../../api/matrix/crossSigning'), () => ({
  uploadDeviceSigning: vi.fn(),
  uploadSignatures: vi.fn(),
}));
vi.mock(import('../../crypto/load'), () => ({ loadCrypto: vi.fn() }));

let counter = 0;

/** Runs the setup of a fresh account over {@link made}; returns the account key. */
async function run(made: FakeCrossSigningMachine): Promise<string> {
  counter += 1;
  const accountKey = `account-${String(counter)}`;
  await setupCrossSigning({
    accountKey,
    userId: '@lain:wired.example',
    machine: made.machine,
    session: SESSION,
  });
  return accountKey;
}

/** The requests {@link sendRequest} was given, in order. */
function sent(): unknown[] {
  return vi.mocked(sendRequest).mock.calls.map(([, request]) => request);
}

describe(setupCrossSigning, () => {
  beforeEach(() => {
    vi.mocked(sendRequest).mockReset().mockResolvedValue(ANSWER);
    vi.mocked(uploadDeviceSigning).mockReset().mockResolvedValue(UPLOADED);
    vi.mocked(loadCrypto)
      .mockReset()
      .mockResolvedValue({ UserId: FakeUserId } as never);
  });

  it('queries our own keys, bootstraps and uploads them when the server has none', async () => {
    const made = machine();

    const key = await run(made);

    expect(made.fake['queryKeysForUsers']).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ id: '@lain:wired.example' }),
    ]);
    expect(made.fake['bootstrapCrossSigning']).toHaveBeenCalledExactlyOnceWith(true);
    expect(uploadDeviceSigning).toHaveBeenCalledExactlyOnceWith(SESSION, SIGNING.body);
    expect(crossSigningState(key)).toBe('ready');
  });

  it('marks the query and the signature upload as sent with the raw answers', async () => {
    const made = machine();

    await run(made);

    expect(sent()).toStrictEqual([QUERY, SIGNATURES]);
    expect(made.fake['markRequestAsSent']?.mock.calls).toStrictEqual([
      ['q', 1, ANSWER.value.body],
      ['s', 4, ANSWER.value.body],
    ]);
  });

  it('queries first, uploads the signing keys second and the signatures last', async () => {
    const made = machine();

    await run(made);

    const [query = 0, signatures = 0] = vi.mocked(sendRequest).mock.invocationCallOrder;
    const [signing = 0] = vi.mocked(uploadDeviceSigning).mock.invocationCallOrder;

    expect(query).toBeLessThan(signing);
    expect(signing).toBeLessThan(signatures);
  });

  it('sends the device key request of the bootstrap before the signing keys', async () => {
    const made = machine({
      bootstrapCrossSigning: vi.fn().mockResolvedValue({
        uploadKeysRequest: KEYS,
        uploadSigningKeysRequest: SIGNING,
        uploadSignaturesRequest: SIGNATURES,
      }),
    });

    const key = await run(made);

    expect(sent()).toStrictEqual([QUERY, KEYS, SIGNATURES]);
    expect(crossSigningState(key)).toBe('ready');
  });

  it('is ready, and uploads nothing, when the server has keys and this device holds them', async () => {
    const made = machine({ getIdentity: vi.fn().mockResolvedValue({}) });

    const key = await run(made);

    expect(made.fake['bootstrapCrossSigning']).not.toHaveBeenCalled();
    expect(uploadDeviceSigning).not.toHaveBeenCalled();
    expect(crossSigningState(key)).toBe('ready');
  });

  it('needs verification when the server has keys and this device holds none', async () => {
    const made = machine({
      getIdentity: vi.fn().mockResolvedValue({}),
      crossSigningStatus: vi
        .fn()
        .mockResolvedValue({ hasMaster: false, hasSelfSigning: false, hasUserSigning: false }),
    });

    const key = await run(made);

    expect(made.fake['bootstrapCrossSigning']).not.toHaveBeenCalled();
    expect(crossSigningState(key)).toBe('needsVerification');
  });

  it('needs verification when this device holds only some of the keys', async () => {
    const made = machine({
      getIdentity: vi.fn().mockResolvedValue({}),
      crossSigningStatus: vi
        .fn()
        .mockResolvedValue({ hasMaster: true, hasSelfSigning: false, hasUserSigning: true }),
    });

    const key = await run(made);

    expect(crossSigningState(key)).toBe('needsVerification');
  });

  it('stops with resetRequired when the upload asks for authentication', async () => {
    const made = machine();
    vi.mocked(uploadDeviceSigning).mockResolvedValue(UIA);

    const key = await run(made);

    expect(crossSigningState(key)).toBe('resetRequired');
    expect(sent()).toStrictEqual([QUERY]);
  });

  it('never tries again for a machine it already ran for', async () => {
    const made = machine();
    vi.mocked(uploadDeviceSigning).mockResolvedValue(UIA);
    await run(made);

    await setupCrossSigning({
      accountKey: 'again',
      userId: '@lain:wired.example',
      machine: made.machine,
      session: SESSION,
    });

    expect(uploadDeviceSigning).toHaveBeenCalledTimes(1);
    expect(made.fake['queryKeysForUsers']).toHaveBeenCalledTimes(1);
    expect(crossSigningState('again')).toBe('unknown');
  });

  it('stops with an error when the device key request does not get through', async () => {
    const made = machine({
      bootstrapCrossSigning: vi.fn().mockResolvedValue({
        uploadKeysRequest: KEYS,
        uploadSigningKeysRequest: SIGNING,
        uploadSignaturesRequest: SIGNATURES,
      }),
    });
    vi.mocked(sendRequest).mockResolvedValueOnce(ANSWER).mockResolvedValueOnce(FAILED);

    const key = await run(made);

    expect(uploadDeviceSigning).not.toHaveBeenCalled();
    expect(crossSigningState(key)).toBe('error');
  });
});
