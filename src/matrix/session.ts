/**
 * The Matrix session of one account (decision 20, docs/MATRIX.md): who the
 * account is on its homeserver, where that is, and a `request` function that is
 * {@link matrixRequest} bound to the account. Every call runs inside
 * `withFreshToken`, so an answer of `M_UNKNOWN_TOKEN` (a 401) trades the
 * account's refresh token once and retries the call once; when that trade
 * fails the account is marked expired exactly as a fedi 401 does. A session
 * is derived from the account store and the detected capabilities at the
 * moment it is asked for, so it only exists while the account is signed in,
 * has a Matrix identity, and its instance still serves Matrix; a session that
 * outlives its sign-out answers every call with the not-logged-in error.
 */
import { useMemo } from 'react';

import type { ApiError } from '../api/errors';
import { type MatrixRequest, matrixRequest } from '../api/matrix/request';
import type { Result } from '../lib/result';
import { useRefreshDeps } from '../state/RefreshContext';
import { type RefreshDeps, accountOf, withFreshToken } from '../state/refreshSession';
import { capabilitiesFor } from '../state/selectors';
import { useAppState } from '../state/StateContext';

/** {@link matrixRequest} bound to one account. */
type BoundRequest = <T>(request: MatrixRequest<T>) => Promise<Result<T, ApiError>>;

/** An account's connection to its Matrix homeserver. */
export type MatrixSession = {
  /** The key of the account that owns the session. */
  readonly accountKey: string;
  /** The account's Matrix user id, e.g. `@lain:wired.example`. */
  readonly userId: string;
  /** The device id of the account's sign-in. */
  readonly deviceId: string;
  /** The homeserver base URL (`caps.matrix.baseUrl`), without `/_matrix`. */
  readonly baseUrl: string;
  /** Sends one call as the account, refreshing its token once on `M_UNKNOWN_TOKEN`. */
  readonly request: BoundRequest;
};

/** The facts a session is built from; a null part means the account has no session. */
type Source = {
  readonly accountKey: string;
  readonly userId: string | null;
  readonly deviceId: string | null;
  readonly baseUrl: string | null;
};

/** {@link matrixRequest} for the account {@link accountKey}, run with whatever token it has by then. */
function bind(deps: RefreshDeps, accountKey: string, baseUrl: string): BoundRequest {
  return async (request) =>
    await withFreshToken(
      deps,
      accountKey,
      async (api) => await matrixRequest({ baseUrl, token: api.token }, request),
    );
}

/** The session {@link source} describes; null when the identity or the homeserver is missing. */
function build(deps: RefreshDeps, source: Source): MatrixSession | null {
  const { accountKey, userId, deviceId, baseUrl } = source;
  if (userId === null || deviceId === null || baseUrl === null) {
    return null;
  }
  return { accountKey, userId, deviceId, baseUrl, request: bind(deps, accountKey, baseUrl) };
}

/**
 * The Matrix session of the account {@link accountKey}: null when it is not
 * signed in, has no Matrix identity, or its instance no longer has the
 * `matrix` capability.
 */
export function matrixSessionFor(deps: RefreshDeps, accountKey: string): MatrixSession | null {
  const matrix = accountOf(deps, accountKey)?.matrix ?? null;
  return build(deps, {
    accountKey,
    userId: matrix?.userId ?? null,
    deviceId: matrix?.deviceId ?? null,
    baseUrl: capabilitiesFor(deps.getState(), accountKey)?.matrix?.baseUrl ?? null,
  });
}

/**
 * {@link matrixSessionFor} for a component: it follows the account list and the
 * detected capabilities, and keeps the same session object while they hold.
 */
export function useMatrixSession(accountKey: string | null): MatrixSession | null {
  const deps = useRefreshDeps();
  const state = useAppState();
  const matrix = state.accounts.find((account) => account.key === accountKey)?.matrix ?? null;
  const userId = matrix?.userId ?? null;
  const deviceId = matrix?.deviceId ?? null;
  const baseUrl = capabilitiesFor(state, accountKey)?.matrix?.baseUrl ?? null;
  return useMemo(
    () => (accountKey === null ? null : build(deps, { accountKey, userId, deviceId, baseUrl })),
    [deps, accountKey, userId, deviceId, baseUrl],
  );
}
