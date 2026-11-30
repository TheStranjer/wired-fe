/**
 * Shared fixtures of the recovery unlock tests (WFE-396): the account data of a
 * set-up account, an account data call that serves it, the call that unlocks,
 * and the reset of the fakes. The tests that use it mock
 * `../../api/matrix/accountData`, `./outgoing`, `./outgoingSenders` and
 * `../../crypto/load`.
 */
import { vi } from 'vitest';

import { setCrossSigningState } from './crossSigningStore';
import { processOutgoing } from './outgoing';
import { sendRequest } from './outgoingSenders';
import { unlockWithRecoveryKey } from './recoveryUnlock';
import { getAccountData, setAccountData } from '../../api/matrix/accountData';
import { loadCrypto } from '../../crypto/load';
import { describeKey, encryptSecret } from '../../crypto/secretStorage';

/** The account the tests unlock for. */
export const USER = '@lain:wired.example';

/** The id of the account's default key. */
export const KEY_ID = 'k1';

/** The homeserver connection the unlock sends with. */
const SESSION = { baseUrl: 'https://matrix.example', token: 'tok' };

/** The seeds of the three cross-signing keys, by the secret that holds them. */
const SEEDS = {
  'm.cross_signing.master': 'bWFzdGVy',
  'm.cross_signing.self_signing': 'c2VsZg',
  'm.cross_signing.user_signing': 'dXNlcg',
};

/** What the fakes answer: what the sender says of a request, and the library's `UserId`. */
export type Answers = {
  readonly sent: Awaited<ReturnType<typeof sendRequest>>;
  readonly userId: unknown;
};

/** The account data a set-up account holds: the key {@link key} under {@link KEY_ID}, and the seeds under {@link secretsKey}. */
export async function storage(
  key: Uint8Array<ArrayBuffer>,
  secretsKey = key,
): Promise<Record<string, unknown>> {
  const store: Record<string, unknown> = {
    'm.secret_storage.default_key': { key: KEY_ID },
    [`m.secret_storage.key.${KEY_ID}`]: await describeKey(key, 'test'),
  };
  for (const [type, seed] of Object.entries(SEEDS)) {
    store[type] = { encrypted: { [KEY_ID]: await encryptSecret(secretsKey, type, seed) } };
  }
  return store;
}

/** Makes the account data answer from {@link store}; what it lacks is `M_NOT_FOUND`. */
export function serve(store: Record<string, unknown>): void {
  vi.mocked(getAccountData).mockImplementation(async (_session, { type }) => {
    await Promise.resolve();
    const found = store[type];
    return found === undefined
      ? {
          ok: false,
          error: {
            kind: 'matrix',
            status: 404,
            error: { type: 'not-found', errcode: 'M_NOT_FOUND', message: 'none' },
          },
        }
      : { ok: true, value: found as never };
  });
}

/** Unlocks account {@link accountKey} over {@link made} with the recovery key {@link text}. */
export async function unlock(
  made: { readonly machine: never },
  text: string,
  accountKey = 'acct',
): ReturnType<typeof unlockWithRecoveryKey> {
  return await unlockWithRecoveryKey(
    { accountKey, userId: USER, machine: made.machine, session: SESSION },
    text,
  );
}

/** Takes every fake back to the start: the sender and the library answer as {@link answers} say, the outgoing run reports one failure, and account `acct` needs verification. */
export function resetFakes(answers: Answers): void {
  vi.mocked(getAccountData).mockReset();
  vi.mocked(setAccountData).mockReset();
  vi.mocked(processOutgoing)
    .mockReset()
    .mockImplementation(async (_machine, _session, report) => {
      await Promise.resolve();
      report({ kind: 'machine', message: 'queued' });
    });
  vi.mocked(sendRequest).mockReset().mockResolvedValue(answers.sent);
  vi.mocked(loadCrypto)
    .mockReset()
    .mockResolvedValue({ UserId: answers.userId } as never);
  setCrossSigningState('acct', 'needsVerification');
}
