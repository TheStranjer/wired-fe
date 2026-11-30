// @vitest-environment node
/**
 * Tests for the account's recovery (WFE-392): what the setup writes to account
 * data and in which order (the key description, the three cross-signing
 * secrets, the default key last), that what it wrote opens with the recovery key
 * it returns, the refusals that write nothing, the key that waits in memory
 * until it is acknowledged, and the status read. The machine and the account
 * data calls are fakes; the encryption is real.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { acknowledgeRecovery, pendingRecoveryKey, recoveryStatus, setUpRecovery } from './recovery';
import { getAccountData, setAccountData } from '../../api/matrix/accountData';
import { decodeRecoveryKey } from '../../crypto/recoveryKey';
import { checkKey, decryptSecret } from '../../crypto/secretStorage';
import { SESSION, machine } from '../../test/crossSigningFakes';

vi.mock(import('../../api/matrix/accountData'), () => ({
  getAccountData: vi.fn(),
  setAccountData: vi.fn(),
}));

const USER = '@lain:wired.example';
const KEYS = { masterKey: 'bWFzdGVy', self_signing_key: 'c2VsZg', userSigningKey: 'dXNlcg' };

/** A machine that holds {@link held} as its exported keys. */
function holding(held: Record<string, unknown> | undefined): ReturnType<typeof machine> {
  const free = vi.fn();
  return machine({
    exportCrossSigningKeys: vi
      .fn()
      .mockResolvedValue(held === undefined ? undefined : { ...held, free }),
    free,
  });
}

/** What was written, in order: type and content. */
function written(): [string, Record<string, unknown>][] {
  return vi
    .mocked(setAccountData)
    .mock.calls.map(([, update]) => [update.type, { ...update.content }]);
}

/** Sets recovery up for a fresh account over {@link made}. */
async function setUp(
  made: ReturnType<typeof machine>,
  accountKey = 'acct',
): Promise<string | null> {
  return await setUpRecovery({ accountKey, userId: USER, machine: made.machine, session: SESSION });
}

/** Takes every call and answer of the account data fakes back to the start. */
function resetFakes(): void {
  vi.mocked(setAccountData).mockReset().mockResolvedValue({ ok: true, value: undefined });
  vi.mocked(getAccountData).mockReset();
}

describe(setUpRecovery, () => {
  beforeEach(resetFakes);

  it('writes the key description, the three secrets, then the default key', async () => {
    await setUp(holding(KEYS));

    const types = written().map(([type]) => type);

    expect(types).toStrictEqual([
      expect.stringMatching(/^m\.secret_storage\.key\.[0-9a-f]{32}$/u),
      'm.cross_signing.master',
      'm.cross_signing.self_signing',
      'm.cross_signing.user_signing',
      'm.secret_storage.default_key',
    ]);
    expect(vi.mocked(setAccountData).mock.calls.every(([session]) => session === SESSION)).toBe(
      true,
    );
  });

  it('writes a description whose check values the recovery key passes', async () => {
    const recoveryKey = await setUp(holding(KEYS));

    const description = written()[0]?.[1];
    const key = decodeRecoveryKey(recoveryKey ?? '');

    expect(description).toMatchObject({
      name: 'WiredFE recovery key',
      algorithm: 'm.secret_storage.v1.aes-hmac-sha2',
    });
    expect(key).toHaveLength(32);
    await expect(
      checkKey(key ?? new Uint8Array(32), description as { iv: string; mac: string }),
    ).resolves.toBe(true);
  });

  it('encrypts each secret under that key, by the id of the default key', async () => {
    const recoveryKey = await setUp(holding(KEYS));

    const entries = written();
    const keyId = entries[0]?.[0].split('.').at(-1) ?? '';
    const key = decodeRecoveryKey(recoveryKey ?? '') ?? new Uint8Array(32);
    const opened = await Promise.all(
      entries.slice(1, 4).map(async ([type, content]) => {
        const encrypted = content['encrypted'] as Record<string, never>;
        return [
          type,
          Object.keys(encrypted),
          await decryptSecret(key, type, encrypted[keyId] as never),
        ];
      }),
    );

    expect(opened).toStrictEqual([
      ['m.cross_signing.master', [keyId], KEYS.masterKey],
      ['m.cross_signing.self_signing', [keyId], KEYS.self_signing_key],
      ['m.cross_signing.user_signing', [keyId], KEYS.userSigningKey],
    ]);
    expect(entries[4]).toStrictEqual(['m.secret_storage.default_key', { key: keyId }]);
  });

  it('keeps the recovery key in memory until it is acknowledged', async () => {
    const recoveryKey = await setUp(holding(KEYS), 'waiting');

    expect(pendingRecoveryKey('waiting')).toBe(recoveryKey);
    expect(pendingRecoveryKey('another')).toBeNull();

    acknowledgeRecovery('waiting');

    expect(pendingRecoveryKey('waiting')).toBeNull();
  });

  it('frees the exported keys after reading them', async () => {
    const made = holding(KEYS);

    await setUp(made);

    expect(made.fake['free']).toHaveBeenCalledExactlyOnceWith();
  });

  it.each([
    ['holds none', undefined],
    ['lacks the master key', { ...KEYS, masterKey: undefined }],
    ['lacks the self-signing key', { ...KEYS, self_signing_key: undefined }],
    ['lacks the user-signing key', { ...KEYS, userSigningKey: undefined }],
  ])('writes nothing when the device %s', async (_name, held) => {
    const answer = await setUp(holding(held), 'refused');

    expect(answer).toBeNull();
    expect(setAccountData).not.toHaveBeenCalled();
    expect(pendingRecoveryKey('refused')).toBeNull();
  });

  it.each([0, 2, 4])(
    'stops when write %i is refused: no default key, nothing pending',
    async (at) => {
      for (let index = 0; index < at; index += 1) {
        vi.mocked(setAccountData).mockResolvedValueOnce({ ok: true, value: undefined });
      }
      vi.mocked(setAccountData).mockResolvedValueOnce({
        ok: false,
        error: { kind: 'network', message: 'down' },
      });

      const answer = await setUp(holding(KEYS), `failing-${String(at)}`);

      expect(answer).toBeNull();
      expect(written()).toHaveLength(at + 1);
      expect(pendingRecoveryKey(`failing-${String(at)}`)).toBeNull();
    },
  );
});

describe(recoveryStatus, () => {
  beforeEach(resetFakes);

  it('finds the id of the default key', async () => {
    vi.mocked(getAccountData).mockResolvedValue({ ok: true, value: { key: 'abc' } });

    await expect(recoveryStatus(SESSION, USER)).resolves.toStrictEqual({
      kind: 'exists',
      keyId: 'abc',
    });
    expect(getAccountData).toHaveBeenCalledExactlyOnceWith(SESSION, {
      userId: USER,
      type: 'm.secret_storage.default_key',
    });
  });

  it('is none when the default key names nothing, or was never set', async () => {
    vi.mocked(getAccountData).mockResolvedValueOnce({ ok: true, value: {} });
    vi.mocked(getAccountData).mockResolvedValueOnce({
      ok: false,
      error: {
        kind: 'matrix',
        status: 404,
        error: { type: 'not-found', errcode: 'M_NOT_FOUND', message: 'none' },
      },
    });

    await expect(recoveryStatus(SESSION, USER)).resolves.toStrictEqual({ kind: 'none' });
    await expect(recoveryStatus(SESSION, USER)).resolves.toStrictEqual({ kind: 'none' });
  });

  it('is an error for any other failure', async () => {
    vi.mocked(getAccountData).mockResolvedValueOnce({
      ok: false,
      error: { kind: 'network', message: 'down' },
    });
    vi.mocked(getAccountData).mockResolvedValueOnce({
      ok: false,
      error: {
        kind: 'matrix',
        status: 403,
        error: { type: 'forbidden', errcode: 'M_FORBIDDEN', message: 'no' },
      },
    });

    await expect(recoveryStatus(SESSION, USER)).resolves.toStrictEqual({ kind: 'error' });
    await expect(recoveryStatus(SESSION, USER)).resolves.toStrictEqual({ kind: 'error' });
  });
});
