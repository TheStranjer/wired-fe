/**
 * Tests for the identity-change check of a room's members (WFE-401): a user
 * whose identity needs approval, or whose verification was lost, counts; a
 * user with an unchanged identity, none at all, or the reader's own identity
 * does not; and a machine that is closed or fails says false. The machine and
 * the wasm module are fakes.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { identityChanged } from './identityChange';
import { machineOf } from './verificationFlow';
import type { OlmMachine } from '../../crypto/machine';

vi.mock(import('./verificationFlow'), () => ({ machineOf: vi.fn() }));
vi.mock(import('../../crypto/load'), () => ({
  loadCrypto: vi.fn(
    async () =>
      await Promise.resolve({
        UserId: class {
          readonly value: string;

          constructor(value: string) {
            this.value = value;
          }
        },
      } as never),
  ),
}));

/** What the fake machine knows of one user: absent, or how their identity stands. */
type Standing = {
  readonly approval?: boolean;
  readonly violation?: boolean;
  readonly own?: boolean;
};

/** A machine that answers {@link standings} by user id. */
function machineWith(standings: Readonly<Record<string, Standing>>): OlmMachine {
  const getIdentity = vi.fn(async (user: { value: string }) => {
    const standing = standings[user.value];
    if (standing === undefined) {
      return undefined;
    }
    const identity = {
      hasVerificationViolation: () => standing.violation ?? false,
      free: vi.fn(),
    };
    return await Promise.resolve(
      standing.own === true
        ? identity
        : { ...identity, identityNeedsUserApproval: () => standing.approval ?? false },
    );
  });
  return { getIdentity } as unknown as OlmMachine;
}

describe(identityChanged, () => {
  beforeEach(() => {
    vi.mocked(machineOf).mockReset();
  });

  it('is true when a member needs the reader to approve a new identity', async () => {
    vi.mocked(machineOf).mockResolvedValue(machineWith({ '@a:x': {}, '@b:x': { approval: true } }));

    await expect(identityChanged('acct', ['@a:x', '@b:x'])).resolves.toBe(true);
  });

  it('is true when a member the reader verified lost their verification', async () => {
    vi.mocked(machineOf).mockResolvedValue(machineWith({ '@b:x': { violation: true } }));

    await expect(identityChanged('acct', ['@b:x'])).resolves.toBe(true);
  });

  it("is false when every identity is unchanged, unknown, or the reader's own", async () => {
    vi.mocked(machineOf).mockResolvedValue(machineWith({ '@a:x': {}, '@me:x': { own: true } }));

    await expect(identityChanged('acct', ['@a:x', '@me:x', '@nobody:x'])).resolves.toBe(false);
  });

  it('is false while the machine is not open, or when it fails', async () => {
    vi.mocked(machineOf).mockResolvedValueOnce(null);

    await expect(identityChanged('acct', ['@a:x'])).resolves.toBe(false);

    vi.mocked(machineOf).mockRejectedValueOnce(new Error('closed'));

    await expect(identityChanged('acct', ['@a:x'])).resolves.toBe(false);
  });
});
