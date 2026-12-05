/**
 * Test doubles for reading elsewhere (decision 22): a session's state moved by
 * the real reducer, a keeper and the mounted screens over it, and the actions
 * that open a home window or a feed of one.
 */
import { ACCOUNT, manualAfter, memoryPlaces, memoryStore } from './readingPlace';
import { type AppState, initialAppState } from '../state/appState';
import { feedWindowOpen } from '../state/feedWindow';
import { homeWindowOpen } from '../state/homeWindow';
import { createPlaceKeeper, type PlaceKeeper } from '../state/placeKeeper';
import { createPlaceScreens, type PlaceScreens } from '../state/placeScreens';
import { type AppAction, appReducer } from '../state/reducer';
import { windowId } from '../windows/model';

/** The feed that merges the account's home. */
export const HOME_FEED = {
  id: 'f1',
  name: 'main',
  sources: [{ accountKey: ACCOUNT.key, source: 'home' }],
} as const;

/** Open the account's home window. */
export const OPEN_HOME: AppAction = {
  type: 'windows',
  action: homeWindowOpen(ACCOUNT, ACCOUNT.key),
};

/** Save {@link HOME_FEED} and open its window. */
export const OPEN_FEED: readonly AppAction[] = [
  { type: 'settings', settings: { feeds: [HOME_FEED] } },
  { type: 'windows', action: feedWindowOpen(HOME_FEED) },
];

/** The id of the window {@link OPEN_HOME} opens. */
export const HOME_ID = windowId(homeWindowOpen(ACCOUNT, ACCOUNT.key).ref);

/** A session, and everything checking and going work with. */
type PlaceSession = {
  readonly keeper: PlaceKeeper;
  readonly screens: PlaceScreens;
  readonly getState: () => AppState;
  readonly dispatch: (action: AppAction) => void;
  readonly timer: ReturnType<typeof manualAfter>;
  readonly store: ReturnType<typeof memoryPlaces>;
};

/** A session after `actions`. */
export function placeSession(actions: readonly AppAction[]): PlaceSession {
  const session = { state: actions.reduce(appReducer, initialAppState()) };
  const dispatch = (action: AppAction): void => {
    session.state = appReducer(session.state, action);
  };
  const getState = (): AppState => session.state;
  const timer = manualAfter();
  const store = memoryPlaces();
  const keeper = createPlaceKeeper({
    store,
    profiles: memoryStore(),
    after: timer.after,
    refresh: { refresher: null, dispatch, getState },
  });
  const screens = createPlaceScreens();
  return { keeper, screens, getState, dispatch, timer, store };
}
