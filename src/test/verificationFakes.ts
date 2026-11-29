/**
 * Fakes of the library's verification objects (WFE-393): a `VerificationRequest`
 * and the `Sas` it turns into, whose state a test moves by hand to play the
 * other side, and the identity classes the module tells apart with
 * `instanceof`. The calls the module makes are `vi.fn`s that answer a request
 * named after the call, so a test can see what was sent.
 */
import { vi } from 'vitest';

/** The emoji a fake SAS shows. */
export const EMOJI = [
  { symbol: '🐶', description: 'Dog' },
  { symbol: '🐱', description: 'Cat' },
];

/** An id object as the library hands out: it prints as its text. */
export class Id {
  readonly value: string;
  constructor(value: string) {
    this.value = value;
  }
  toString(): string {
    return this.value;
  }
}

/** An outgoing request the module sends along, named {@link name}. */
export function out(name: string): never {
  return { id: name, type: 3 } as never;
}

/** Builds a SAS; {@link fakeSas} gives it its type. */
function buildSas(weStarted: boolean) {
  const state = {
    accepted: false,
    presentable: false,
    confirmed: false,
    done: false,
    cancelCode: undefined as string | undefined,
  };
  const cancelWith = (code: string) => {
    state.cancelCode = code;
    return out(`cancel-${code}`);
  };
  return {
    state,
    weStarted: () => weStarted,
    emoji: () => (state.presentable ? EMOJI : undefined),
    canBePresented: () => state.presentable,
    haveWeConfirmed: () => state.confirmed,
    isDone: () => state.done,
    isCancelled: () => state.cancelCode !== undefined,
    cancelInfo: () =>
      state.cancelCode === undefined ? undefined : { cancelCode: () => state.cancelCode },
    accept: vi.fn(() => {
      const fresh = !state.accepted;
      state.accepted = true;
      return fresh ? out('sas-accept') : undefined;
    }),
    confirm: vi.fn(async () => {
      state.confirmed = true;
      return await Promise.resolve([out('sas-mac')]);
    }),
    cancel: vi.fn(() => cancelWith('m.user')),
    cancelWithCode: vi.fn((code: string) => cancelWith(code)),
  };
}

/** A fake SAS. */
type FakeSas = ReturnType<typeof buildSas>;

/** A SAS, in the state of {@link weStarted}. */
export function fakeSas(weStarted: boolean): FakeSas {
  return buildSas(weStarted);
}

/** What a fake request is made from. */
type RequestInit = {
  readonly flowId: string;
  readonly user: string;
  readonly device?: string;
  readonly weStarted: boolean;
  readonly phase?: number;
  readonly remainingMs?: number;
};

/** Builds a request; {@link fakeRequest} gives it its type. */
function buildRequest(init: RequestInit) {
  const state = {
    phase: init.phase ?? 1,
    sas: null as FakeSas | null,
    cancelCode: undefined as string | undefined,
    remainingMs: init.remainingMs ?? 600_000,
  };
  return {
    state,
    flowId: init.flowId,
    otherUserId: new Id(init.user),
    otherDeviceId: init.device === undefined ? undefined : new Id(init.device),
    get cancelInfo() {
      return state.cancelCode === undefined ? undefined : { cancelCode: () => state.cancelCode };
    },
    phase: () => state.phase,
    weStarted: () => init.weStarted,
    getVerification: () => state.sas ?? undefined,
    timeRemainingMillis: () => state.remainingMs,
    accept: vi.fn(() => {
      state.phase = 2;
      return out('accept');
    }),
    startSas: vi.fn(async () => {
      state.phase = 3;
      state.sas = fakeSas(true);
      return await Promise.resolve([state.sas, out('start')] as const);
    }),
    cancel: vi.fn(() => {
      state.phase = 5;
      state.cancelCode = 'm.user';
      return out('cancel');
    }),
  };
}

/** A fake request. */
export type FakeRequest = ReturnType<typeof buildRequest>;

/** A request in {@link RequestInit}'s state; `state.phase` 0-5 is the library's phase. */
export function fakeRequest(init: RequestInit): FakeRequest {
  return buildRequest(init);
}

/** The identity of our own user: asking it for a verification gives {@link made}. */
export class OwnUserIdentity {
  readonly requestVerification: () => Promise<readonly [FakeRequest, never]>;
  constructor(made: readonly [FakeRequest, never]) {
    this.requestVerification = vi.fn(async () => await Promise.resolve(made));
  }
}

/** The identity of another user: asking it for a verification gives the request of the room event. */
export class OtherUserIdentity {
  readonly requestVerification = vi.fn<(room: Id, event: Id) => FakeRequest | undefined>(
    () => undefined,
  );
}

/** The SAS a request has moved on to; the test fails when it has none. */
export function sasIn(request: FakeRequest): FakeSas {
  if (request.state.sas === null) {
    throw new Error('the request has no SAS');
  }
  return request.state.sas;
}
