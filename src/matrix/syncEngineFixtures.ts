/**
 * Shared scaffolding of the sync engine tests: a session with no network, a
 * scripted fake `syncOnce` that answers from a queue, and builders for
 * responses and errors. Time is driven by the tests' fake timers.
 */
import * as v from 'valibot';
import { vi } from 'vitest';

import type { MatrixSession } from './session';
import type { SyncDeps } from './syncEngine';
import type { ApiError } from '../api/errors';
import { type SyncResponse, SyncResponseSchema } from '../api/schemas/matrix/sync';
import { type Result, err, ok } from '../lib/result';
import type { AppAction } from '../state/reducer';

/** A session that never reaches a homeserver: the fakes below ignore it. */
export const FAKE_SESSION: MatrixSession = {
  accountKey: 'https://wired.example#1',
  userId: '@lain:wired.example',
  deviceId: 'ABCDEFGHIJ',
  baseUrl: 'https://wired.example',
  request: vi.fn(),
};

/** A parsed response carrying {@link nextBatch} and whatever {@link extra} adds to the wire body. */
export function response(
  nextBatch: string,
  extra: Readonly<Record<string, unknown>> = {},
): SyncResponse {
  return v.parse(SyncResponseSchema, { next_batch: nextBatch, ...extra });
}

/** A transport failure. */
export const NETWORK: ApiError = { kind: 'network', message: 'down' };

/** A homeserver error response of {@link type}. */
function matrixError(
  status: number,
  error: Extract<ApiError, { kind: 'matrix' }>['error'],
): ApiError {
  return { kind: 'matrix', status, error };
}

/** `M_UNKNOWN_TOKEN`: what reaches the loop once the session could not refresh. */
export const UNKNOWN_TOKEN: ApiError = matrixError(401, {
  type: 'unknown-token',
  errcode: 'M_UNKNOWN_TOKEN',
  message: 'Expired',
  softLogout: false,
});

/** `M_LIMIT_EXCEEDED` asking to wait {@link retryAfterMs}. */
export function limited(retryAfterMs: number | null): ApiError {
  return matrixError(429, {
    type: 'limit-exceeded',
    errcode: 'M_LIMIT_EXCEEDED',
    message: 'Slow down',
    retryAfterMs,
  });
}

/** What a scripted `syncOnce` does on its next call: answer, or hang until aborted. */
export type Step = Result<SyncResponse, ApiError> | 'hang';

/** A successful step. */
export function answer(nextBatch: string): Step {
  return ok(response(nextBatch));
}

/** A failed step. */
export function fail(error: ApiError): Step {
  return err(error);
}

/** The fakes a loop is started with, and what they were called with. */
export type Fakes = {
  readonly deps: SyncDeps;
  readonly syncOnce: ReturnType<typeof vi.fn<SyncDeps['syncOnce']>>;
  readonly filterIdFor: ReturnType<typeof vi.fn<SyncDeps['filterIdFor']>>;
  readonly dispatch: ReturnType<typeof vi.fn<(action: AppAction) => void>>;
  /** The fake Olm machine step; resolves at once. */
  readonly receive: ReturnType<typeof vi.fn<SyncDeps['receive']>>;
  /** The fake decryption step (WFE-389); answers the response it is given. */
  readonly decrypt: ReturnType<typeof vi.fn<SyncDeps['decrypt']>>;
  /** The signals `syncOnce` was called with, in order. */
  readonly signals: AbortSignal[];
};

/** The aborted error a hanging call ends with. */
const ABORTED: ApiError = { kind: 'aborted' };

/**
 * Fakes whose `syncOnce` answers {@link steps} in order, then hangs; a hanging
 * call ends with `aborted` when its signal does. The filter is `f1`.
 */
export function fakes(steps: readonly Step[], filter: Result<string, ApiError> = ok('f1')): Fakes {
  const queue = [...steps];
  const signals: AbortSignal[] = [];
  const syncOnce = vi.fn<SyncDeps['syncOnce']>(async (_session, _options, signal) => {
    signals.push(signal);
    const step = queue.shift() ?? 'hang';
    if (step !== 'hang') {
      return await Promise.resolve(step);
    }
    return await new Promise((resolve) => {
      signal.addEventListener('abort', () => {
        resolve(err(ABORTED));
      });
    });
  });
  const filterIdFor = vi.fn<SyncDeps['filterIdFor']>(async () => await Promise.resolve(filter));
  const dispatch = vi.fn<(action: AppAction) => void>();
  const receive = vi.fn<SyncDeps['receive']>(async () => {
    await Promise.resolve();
  });
  const decrypt = vi.fn<SyncDeps['decrypt']>(
    async (_accountKey, synced) => await Promise.resolve(synced),
  );
  return {
    deps: { syncOnce, filterIdFor, receive, decrypt },
    syncOnce,
    filterIdFor,
    dispatch,
    receive,
    decrypt,
    signals,
  };
}
