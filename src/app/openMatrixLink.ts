/**
 * Opening a `matrix.to` or `matrix:` link that was clicked in rendered content
 * (WFE-387): the link becomes the Matrix hash route it spells, opened for the
 * account that opens Matrix routes (src/features/route/matrixRouteSession) and
 * placed as the click asks (decision 13). The servers the link names go to the
 * join when the route ends in one. With no account that has Matrix nothing is
 * opened and nothing is printed: the link stays the browser's.
 */

import { matrixRouteSession } from '../features/route/matrixRouteSession';
import { openMatrixRoute } from '../features/route/openMatrixRoute';
import type { ClickModifiers } from '../lib/clickModifiers';
import { type MatrixLink, matrixLinkRoute } from '../lib/matrixLinks';
import { matrixSessionFor } from '../matrix/session';
import { clickOpen } from '../state/placementFromClick';
import type { RefreshDeps } from '../state/refreshSession';
import { activeAccount } from '../state/selectors';

/** Opens {@link link} as {@link click} places it; false, and nothing done, when no account has Matrix. */
export function openMatrixLink(
  link: MatrixLink,
  click: ClickModifiers,
  deps: RefreshDeps,
): boolean {
  const state = deps.getState();
  const session = matrixRouteSession(activeAccount(state), state.accounts, (key) =>
    matrixSessionFor(deps, key),
  );
  if (session === null) {
    return false;
  }
  void openMatrixRoute(matrixLinkRoute(link), {
    session,
    dispatch: deps.dispatch,
    getState: deps.getState,
    via: link.via,
    place: (open) => clickOpen(state.settings, open, click),
  });
  return true;
}
