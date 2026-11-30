/**
 * Fakes for the tests of the cross-signing setup (WFE-384): the requests the
 * machine hands out, the answers the senders give, the library's `UserId`, and a
 * machine whose calls a test can replace.
 */
import { type Mock, vi } from 'vitest';

/** The session every test sends with. */
export const SESSION = { baseUrl: 'https://matrix.example', token: 'tok' };
/** The keys query of our own user. */
export const QUERY = { id: 'q', type: 1, body: '{ "query" : 1 }' };
/** The signature upload of the bootstrap. */
export const SIGNATURES = { id: 's', type: 4, body: '{ "sigs" : 1 }' };
/** The signing keys upload of the bootstrap. */
export const SIGNING = { body: '{ "master_key" : 1 }' };
/** The optional device key upload of the bootstrap. */
export const KEYS = { id: 'k', type: 0, body: '{ "keys" : 1 }' };
/** A request that went through. */
export const ANSWER = { ok: true, value: { status: 200, body: '{ "answer" : 1 }' } } as const;
/** A request that did not. */
export const FAILED = { ok: false, error: { kind: 'network', message: 'down' } } as const;
/** An upload the server wants authentication for. */
export const UIA = {
  ok: true,
  value: { kind: 'uiaRequired', flows: [], session: null, completed: [], params: {}, body: '{}' },
} as const;
/** An upload the server took. */
export const UPLOADED = { ok: true, value: { kind: 'done', status: 200, body: '{}' } } as const;
/** Every private key held. */
const ALL = { hasMaster: true, hasSelfSigning: true, hasUserSigning: true };

/** Stands in for the library's `UserId`: it keeps the id it is given. */
export class FakeUserId {
  public readonly id: string;

  public constructor(id: string) {
    this.id = id;
  }
}

/** A fake machine and its calls. */
export type FakeCrossSigningMachine = {
  /** Stands in for an `OlmMachine`; typed `never` because test support may not import the crypto layer. */
  readonly machine: never;
  readonly fake: Record<string, Mock>;
};

/** A fake machine whose server has no keys of ours; `over` replaces any of its calls. */
export function machine(over: Record<string, unknown> = {}): FakeCrossSigningMachine {
  const fake = {
    queryKeysForUsers: vi.fn().mockReturnValue(QUERY),
    markRequestAsSent: vi.fn().mockResolvedValue(true),
    getIdentity: vi.fn().mockResolvedValue(undefined),
    crossSigningStatus: vi.fn().mockResolvedValue(ALL),
    bootstrapCrossSigning: vi.fn().mockResolvedValue({
      uploadKeysRequest: undefined,
      uploadSigningKeysRequest: SIGNING,
      uploadSignaturesRequest: SIGNATURES,
    }),
    ...over,
  };
  return { fake, machine: fake as never };
}
