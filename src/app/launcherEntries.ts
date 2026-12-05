/**
 * The rows of the view lists that open a view in a new place (WFE-298,
 * WFE-299): the pane menus' own rows less the ones that need a pane or a
 * window already open. `Attach media…` opens no view, and `Existing window…`
 * would pull in a window from another desktop, which the launcher never does.
 * The start menu also drops `Same window`, which would run a bare `/float` on
 * the focused pane instead of opening a view. Pure.
 */

import type { PaneMenuEntry } from './paneMenu';
import { hasFeature } from '../capabilities/capabilities';
import type { Registry } from '../commands/types';
import type { AppState } from '../state/appState';
import { scrobblingAccount } from '../state/scrobbleWindow';
import { capabilitiesFor, windowAccountKey } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** {@link entries} without `Attach media…` and `Existing window…`. */
export function launcherEntries(entries: readonly PaneMenuEntry[]): readonly PaneMenuEntry[] {
  return entries.filter((entry) => entry.id !== 'attach' && entry.pick !== 'window');
}

/** {@link launcherEntries} of {@link entries} without `Same window` too: the rows of the start menu. */
export function startMenuEntries(entries: readonly PaneMenuEntry[]): readonly PaneMenuEntry[] {
  return launcherEntries(entries).filter((entry) => entry.id !== 'same');
}

/**
 * The start menu's Go to reading place row, labelled {@link label}: there only
 * while the focused window's account keeps a home marker (decision 22).
 */
export function placeEntries(state: AppState, label: string): readonly PaneMenuEntry[] {
  const accountKey = windowAccountKey(state, state.windows.activeId);
  const capabilities = capabilitiesFor(state, accountKey);
  if (capabilities === null || !hasFeature(capabilities, 'homeMarker')) {
    return [];
  }
  return [{ id: 'place', label, text: '/place go', literal: true, pick: null, ask: null }];
}

/**
 * The start menu's Scrobble row, labelled {@link label}: there only while the
 * posting account's instance takes listens. It runs `/scrobble` as a float,
 * through `/as` when {@link registry}, narrowed to the active account, lacks
 * the command.
 */
export function scrobbleEntries(
  state: AppState,
  registry: Registry,
  label: string,
): readonly PaneMenuEntry[] {
  const account = scrobblingAccount(state, activeWindow(state.windows));
  const capabilities = capabilitiesFor(state, account?.key ?? null);
  if (account === null || capabilities === null || !hasFeature(capabilities, 'scrobbles')) {
    return [];
  }
  const line = '/scrobble --in float';
  const text = registry.byName.has('scrobble') ? line : `/as @${account.handle} ${line}`;
  return [{ id: 'scrobble', label, text, literal: true, pick: null, ask: null }];
}
