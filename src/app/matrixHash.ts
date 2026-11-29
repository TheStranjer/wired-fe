/**
 * Opening a Matrix hash route (decision 4, WFE-375) from the address bar: the
 * session of the account that opens it (src/features/route/matrixRouteSession)
 * is looked up and the route handed to src/features/route/openMatrixRoute. With
 * no account that has Matrix, one info line says so and the hash is kept.
 */

import { routeHint } from './routeHint';
import type { StoredAccount } from '../accounts/accountStore';
import { matrixRouteSession } from '../features/route/matrixRouteSession';
import { openMatrixRoute } from '../features/route/openMatrixRoute';
import type { MatrixRoute } from '../lib/matrixRoute';
import { matrixSessionFor } from '../matrix/session';
import { printAction } from '../state/appState';
import type { RefreshDeps } from '../state/refreshSession';
import { STATUS_WINDOW_ID } from '../windows/model';

/** What opening a Matrix route reads: the accounts, and the refresh deps that make their sessions. */
type MatrixHashDeps = {
  readonly active: StoredAccount | null;
  readonly accounts: readonly StoredAccount[];
  readonly refresh: RefreshDeps;
};

/** Opens {@link route}; false, with the hint printed, when no account has Matrix. */
export function openMatrixHash(route: MatrixRoute, deps: MatrixHashDeps): boolean {
  const { active, accounts, refresh } = deps;
  const session = matrixRouteSession(active, accounts, (key) => matrixSessionFor(refresh, key));
  if (session === null) {
    refresh.dispatch(printAction(STATUS_WINDOW_ID, 'info', routeHint(route)));
    return false;
  }
  void openMatrixRoute(route, {
    session,
    dispatch: refresh.dispatch,
    getState: refresh.getState,
  });
  return true;
}
