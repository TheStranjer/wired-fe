/**
 * The Matrix session a command-test context hands out (WFE-408): the shape of
 * `matrixSessionFor` (src/matrix/session) without its token refresh, which the
 * test-support layer may not import. It is null for an account that is not
 * signed in, has no Matrix identity, or whose instance has no `matrix`
 * capability, and otherwise sends through {@link matrixRequest} with the
 * account's token.
 */
import { type BoundMatrixSession, matrixRequest } from '../api/matrix/request';
import type { AppState } from '../state/appState';
import { accountByKey, capabilitiesFor } from '../state/selectors';

/** The session of {@link accountKey} in {@link state}, or null when it has none. */
export function fakeMatrixSession(state: AppState, accountKey: string): BoundMatrixSession | null {
  const account = accountByKey(state, accountKey);
  const baseUrl = capabilitiesFor(state, accountKey)?.matrix?.baseUrl;
  if (account === null || account.matrix === null || baseUrl === undefined) {
    return null;
  }
  const { token } = account;
  return { baseUrl, request: async (request) => await matrixRequest({ baseUrl, token }, request) };
}
