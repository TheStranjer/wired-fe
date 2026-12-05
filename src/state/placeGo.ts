/**
 * Going to a place read elsewhere (decision 22): focus a pane showing the
 * account's home, switching desktops if need be, or open it by placement
 * (decision 13) in a pane or float of its own; then have the window take the
 * reader to the entry. Nothing is closed and no pane is given another window.
 */
import { findHomeSpot } from './homeShown';
import { homeWindowOpen } from './homeWindow';
import type { CheckDeps } from './placeCheck';
import { type Placement, resolvePlacement } from './placement';
import type { AppAction } from './reducer';
import { accountByKey, bufferFor } from './selectors';
import type { StoredAccount } from '../accounts/accountStore';
import { windowId } from '../windows/model';

/** What going needs on top of checking. */
export type GoDeps = CheckDeps & { readonly dispatch: (action: AppAction) => void };

/** The configured placement, except that `here` and `hidden` become a split beside. */
function beside(placement: Placement): Placement {
  return placement === 'here' || placement === 'hidden' ? 'vsplit' : placement;
}

/** Focus a pane showing the account's home, or open one; answers its window. */
function showHome({ getState, dispatch }: GoDeps, account: StoredAccount): string {
  const state = getState();
  const spot = findHomeSpot(state, account.key);
  if (spot === null) {
    const action = homeWindowOpen(account, state.activeAccountKey);
    const placement = beside(resolvePlacement(state.settings, 'home', null));
    dispatch({ type: 'openPlaced', action, placement });
    return windowId(action.ref);
  }
  if (spot.desktop !== state.layout.active + 1) {
    dispatch({ type: 'layout', action: { type: 'goToDesktop', n: spot.desktop } });
  }
  dispatch({ type: 'layout', action: { type: 'focusPane', paneId: spot.paneId } });
  return spot.windowId;
}

/** Take the reader to entry `id` of the account's home, and make it this tab's place. */
export function goToPlace(deps: GoDeps, accountKey: string, id: string): void {
  const account = accountByKey(deps.getState(), accountKey);
  if (account === null) {
    return;
  }
  const shown = showHome(deps, account);
  const catchUp = bufferFor(deps.getState(), shown).load === 'loaded';
  deps.screens.jump(shown, { accountKey, place: id, catchUp });
  deps.keeper.adopt({ accountKey, timeline: 'home' }, id);
}
