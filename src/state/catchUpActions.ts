/**
 * A catch-up signal as the reducer takes it (decision 21): one `catchUp` ask
 * for every open window it concerns (./catchUpSignal), shown or not, on any
 * desktop; a feed is asked for the concerned sources only.
 */

import type { AppState } from './appState';
import { bufferReducer } from './bufferActions';
import type { CatchUpAction } from './bufferAsks';
import { type CatchUpSignal, concernedSources, concerns, feedSourcesOf } from './catchUpSignal';
import type { Feeds } from './feeds';
import type { WindowState } from '../windows/model';

/** The ask {@link signal} makes of the concerned window {@link win}. */
function askFor(signal: CatchUpSignal, win: WindowState, feeds: Feeds): CatchUpAction {
  const ask: CatchUpAction = { type: 'catchUp', windowId: win.id };
  return win.ref.kind === 'feed'
    ? { ...ask, sources: concernedSources(signal, feedSourcesOf(feeds, win)) }
    : ask;
}

/** Ask every window {@link signal} concerns to catch up; the same state when none can. */
export function applyCatchUpSignal(state: AppState, signal: CatchUpSignal): AppState {
  const { feeds } = state.settings;
  return state.windows.windows
    .filter((win) => concerns(signal, win, feeds))
    .reduce((next, win) => bufferReducer(next, askFor(signal, win, feeds)), state);
}
