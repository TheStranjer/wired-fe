/**
 * The session's reading places in front of the tree (decision 22): one
 * {@link PlaceKeeper}, the mounted windows ({@link PlaceScreens}), the timer and entry geometry the windows use (both
 * injectable), and the writes made when the tab is hidden or the page goes.
 * Without this provider no window keeps a place.
 */
import { createContext, use, useEffect, useState, type JSX, type ReactNode } from 'react';

import { type After, timeoutAfter } from '../api/streamTimer';
import type { ProfileStorage } from '../capabilities/profileCache';
import type { PlaceStore } from '../lib/placeTimeline';
import type { AppState } from '../state/appState';
import { createPlaceKeeper, type PlaceKeeper } from '../state/placeKeeper';
import { createPlaceScreens, type PlaceScreens } from '../state/placeScreens';
import { useRefreshDeps } from '../state/RefreshContext';
import { DOM_ENTRY_VIEW, type EntryView } from '../ui/entryView';

/** What a window keeping a place works with. */
export type ReadingPlaces = {
  readonly keeper: PlaceKeeper;
  readonly screens: PlaceScreens;
  readonly after: After;
  readonly view: EntryView;
  /** The app state as it is now. */
  readonly getState: () => AppState;
};

/** The provider's places; null where none was. */
const ReadingPlacesContext = createContext<ReadingPlaces | null>(null);

/** The session's reading places, or null outside a {@link ReadingPlacesProvider}. */
export function useReadingPlaces(): ReadingPlaces | null {
  return use(ReadingPlacesContext);
}

/** Write to the server as the tab is hidden or the page goes; answers how to stop. */
function watchLeaving(keeper: PlaceKeeper): () => void {
  const hidden = (): void => {
    if (document.visibilityState === 'hidden') {
      keeper.leave();
    }
  };
  const gone = (): void => {
    keeper.leave();
  };
  document.addEventListener('visibilitychange', hidden);
  window.addEventListener('pagehide', gone);
  return () => {
    document.removeEventListener('visibilitychange', hidden);
    window.removeEventListener('pagehide', gone);
    keeper.stop();
  };
}

/** Props of {@link ReadingPlacesProvider}. */
type ProviderProps = {
  readonly store: PlaceStore;
  /** The cached instance profiles, dropped when markers turn out unserved. */
  readonly profiles: ProfileStorage;
  readonly after?: After;
  readonly view?: EntryView;
  readonly children: ReactNode;
};

/** Keep one session's reading places for {@link ProviderProps.children}. */
export function ReadingPlacesProvider(props: ProviderProps): JSX.Element {
  const { store, profiles, after = timeoutAfter, view = DOM_ENTRY_VIEW, children } = props;
  const refresh = useRefreshDeps();
  const [places] = useState<ReadingPlaces>(() => ({
    keeper: createPlaceKeeper({ store, profiles, refresh, after }),
    screens: createPlaceScreens(),
    after,
    view,
    getState: refresh.getState,
  }));
  useEffect(() => watchLeaving(places.keeper), [places]);
  return <ReadingPlacesContext value={places}>{children}</ReadingPlacesContext>;
}
