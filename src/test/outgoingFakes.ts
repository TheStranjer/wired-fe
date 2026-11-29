/**
 * Fakes for the tests of the Olm machine's outgoing requests (WFE-369): a
 * machine whose queue is a list of batches, the requests it hands out, and a
 * gate that holds calls until a test lets them go.
 */
import { type Mock, vi } from 'vitest';

/** The session every test sends with. */
export const SESSION = { baseUrl: 'https://matrix.example', token: 'tok' };

/** The answer every fake wrapper gives: a 200 whose body a re-stringify would change. */
export const ANSWER = { ok: true, value: { status: 200, body: '{ "raw" : 1 }' } } as const;

/** A request body with spacing that a parse and re-stringify would change. */
export const BODY = '{ "a" :  1 }';

/** A request as the library hands it out; `type` is the library's `RequestType` number. */
export type Fake = { readonly id: string | undefined; readonly type: number } & Record<
  string,
  unknown
>;

/** A fake machine and the calls made to it. */
export type FakeMachine = {
  /** Stands in for an `OlmMachine`; typed `never` because test support may not import the crypto layer. */
  readonly machine: never;
  readonly outgoing: Mock<() => Promise<Fake[]>>;
  readonly marked: Mock<(id: string, type: number, body: string) => Promise<true>>;
};

/** A machine whose queue is {@link batches}, one batch per `outgoingRequests` call, then empty. */
export function machineOf(...batches: Fake[][]): FakeMachine {
  const outgoing = vi.fn<() => Promise<Fake[]>>();
  for (const batch of batches) {
    outgoing.mockResolvedValueOnce(batch);
  }
  outgoing.mockResolvedValue([]);
  const marked = vi.fn<(id: string, type: number, body: string) => Promise<true>>();
  marked.mockResolvedValue(true);
  const machine: never = { outgoingRequests: outgoing, markRequestAsSent: marked } as never;
  return { machine, outgoing, marked };
}

/** Holds calls until the test lets them go, and tells when some number of them are held. */
export type Gate = {
  /** Called by the fake under test: waits until {@link release}. */
  readonly enter: () => Promise<void>;
  /** Resolves once {@link count} calls are waiting. */
  readonly held: (count: number) => Promise<void>;
  /** Lets every waiting call go. */
  readonly release: () => void;
  /** The most calls that were ever inside at once. */
  readonly peak: () => number;
};

/** A new {@link Gate}. */
export function gate(): Gate {
  const open: (() => void)[] = [];
  const watchers = new Map<number, () => void>();
  let flying = 0;
  let highest = 0;
  return {
    enter: async () => {
      flying += 1;
      highest = Math.max(highest, flying);
      await new Promise<void>((resolve) => {
        open.push(resolve);
        watchers.get(open.length)?.();
      });
      flying -= 1;
    },
    held: async (count) => {
      await new Promise<void>((resolve) => {
        if (open.length === count) {
          resolve();
        }
        watchers.set(count, resolve);
      });
    },
    release: () => {
      for (const resolve of open.splice(0)) {
        resolve();
      }
    },
    peak: () => highest,
  };
}
