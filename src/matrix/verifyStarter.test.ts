/**
 * Tests for the Matrix side of `/verify` (WFE-400): one line per state the
 * machine cannot verify in, and each request form reaching the verification
 * API with its arguments and turning its answer into the session's id and user.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { machineStateFor } from './crypto/machineOwner';
import { requestOwnDevice, requestUser } from './crypto/verification';
import { sessionFor } from './crypto/verificationTestKit';
import { startVerify, verifyRefusal } from './verifyStarter';

vi.mock(import('./crypto/machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));
vi.mock(import('./crypto/verification'), () => ({
  requestOwnDevice: vi.fn(),
  requestUser: vi.fn(),
  accept: vi.fn(),
  cancel: vi.fn(),
  confirmMatch: vi.fn(),
  onIncoming: vi.fn(),
  onSessionChange: vi.fn(),
  reportMismatch: vi.fn(),
  sessionOf: vi.fn(),
  startEmoji: vi.fn(),
  startVerification: vi.fn(),
}));

const KEY = 'https://wired.example|1';

describe(verifyRefusal, () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('has nothing to say when the machine is open', () => {
    vi.mocked(machineStateFor).mockReturnValue('open');

    expect(verifyRefusal(KEY)).toBeNull();
    expect(machineStateFor).toHaveBeenCalledExactlyOnceWith(KEY);
  });

  it.each([
    ['opening', 'Encryption is still starting'],
    ['lockedElsewhere', 'Encryption is active in another tab'],
    ['failed', 'Encryption is not running for this account'],
    [null, 'Encryption is not running for this account'],
  ] as const)('says one line for a machine that is %s', (state, line) => {
    vi.mocked(machineStateFor).mockReturnValue(state);

    expect(verifyRefusal(KEY)).toBe(line);
  });
});

describe(startVerify, () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('asks all own devices and answers the session', async () => {
    vi.mocked(requestOwnDevice).mockResolvedValue(sessionFor(KEY, { direction: 'outgoing' }));

    const answer = await startVerify(KEY, { kind: 'own', deviceId: null });

    expect(answer).toStrictEqual({ ok: true, sessionId: `${KEY}|$flow`, user: '@bob:example.org' });
    expect(requestOwnDevice).toHaveBeenCalledExactlyOnceWith(KEY, undefined);
  });

  it('asks one own device', async () => {
    vi.mocked(requestOwnDevice).mockResolvedValue(sessionFor(KEY));

    await startVerify(KEY, { kind: 'own', deviceId: 'DEVICE' });

    expect(requestOwnDevice).toHaveBeenCalledExactlyOnceWith(KEY, 'DEVICE');
  });

  it('asks a user in a room', async () => {
    vi.mocked(requestUser).mockResolvedValue(sessionFor(KEY));

    const answer = await startVerify(KEY, { kind: 'user', userId: '@bob:x', roomId: '!r:x' });

    expect(answer.ok).toBe(true);
    expect(requestUser).toHaveBeenCalledExactlyOnceWith(KEY, '@bob:x', '!r:x');
    expect(requestOwnDevice).not.toHaveBeenCalled();
  });

  it('says one line when the API made no session', async () => {
    vi.mocked(requestOwnDevice).mockResolvedValue(null);

    const answer = await startVerify(KEY, { kind: 'own', deviceId: null });

    expect(answer).toStrictEqual({
      ok: false,
      message: 'The verification could not start: that device or user is not known yet',
    });
  });
});
