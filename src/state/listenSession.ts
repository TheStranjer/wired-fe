/**
 * Whose listens may be asked for (decision 23): only with the `listens`
 * setting on, by a signed-in account whose instance has `scrobbles`.
 */
import { isAnonKey } from './anonAccount';
import type { AppState } from './appState';
import { sessionFor, sessionHasFeature } from './selectors';
import type { ApiSession } from '../api/session';

/** The session to ask with as `accountKey`; null when nothing may be asked. */
export function listenSession(state: AppState, accountKey: string | null): ApiSession | null {
  if (!state.settings.listens || isAnonKey(accountKey)) {
    return null;
  }
  return sessionHasFeature(state, accountKey, 'scrobbles') ? sessionFor(state, accountKey) : null;
}
