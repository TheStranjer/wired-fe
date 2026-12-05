/**
 * Shared setup for the filter tests (decision 15): a signed-in account with one
 * window of a chosen kind holding the given posts, its v1 filters in the state,
 * all built through the real reducer.
 */
import { status } from './fixtures';
import { memoryBackend } from './memoryBackend';
import type { StoredAccount } from '../accounts/accountStore';
import type { FilterContext, FilterV1 } from '../api/schemas/filter';
import type { Status } from '../api/schemas/status';
import { type AppState, initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { DEFAULT_SETTINGS, type Settings } from '../state/settings';
import { createStore } from '../storage/store';
import { windowId, type WindowRef } from '../windows/model';

const ORIGIN = 'https://wired.example';

/** An in-memory profile cache: the views' tests may not import src/storage themselves. */
export const FILTER_PROFILES = createStore('profiles', memoryBackend());

/** The signed-in account every window here belongs to. */
export const FILTER_ACCOUNT: StoredAccount = {
  key: `${ORIGIN}#1`,
  origin: ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
};

/** The home window of {@link FILTER_ACCOUNT}. */
const FILTER_HOME: WindowRef = {
  kind: 'home',
  accountKey: FILTER_ACCOUNT.key,
  target: null,
};

export const FILTER_HOME_ID = windowId(FILTER_HOME);

/** A v1 filter on `phrase`, in force at home unless `extras` says otherwise. */
export function filterV1(phrase: string, extras: Partial<FilterV1> = {}): FilterV1 {
  const context: readonly FilterContext[] = ['home'];
  return {
    id: phrase,
    phrase,
    context,
    whole_word: false,
    irreversible: false,
    expires_at: null,
    ...extras,
  };
}

/** A status the server says matched a filter titled "Muted". */
export function serverFiltered(
  id: string,
  action: 'warn' | 'hide' | 'blur',
  extras: Record<string, unknown> = {},
): Status {
  const filter = { id: '1', title: 'Muted', filter_action: action };
  return status(id, { filtered: [{ filter }], ...extras });
}

/** What a {@link filterDesk} holds. */
type Desk = {
  readonly ref?: WindowRef;
  readonly statuses?: readonly Status[];
  readonly filters?: readonly FilterV1[];
  readonly settings?: Settings;
};

/** The state with the window active, its posts in it and the account's filters fetched. */
export function filterDesk(desk: Desk = {}): AppState {
  const { ref = FILTER_HOME, statuses = [], filters = [], settings = DEFAULT_SETTINGS } = desk;
  const signed = appReducer(initialAppState(settings), {
    type: 'accounts',
    accounts: [FILTER_ACCOUNT],
    activeKey: FILTER_ACCOUNT.key,
  });
  const opened = appReducer(signed, {
    type: 'windows',
    action: { type: 'open', ref, title: ref.kind },
  });
  const posted = appReducer(opened, {
    type: 'statuses',
    windowId: windowId(ref),
    statuses,
    where: 'newer',
  });
  return appReducer(posted, { type: 'filters', accountKey: FILTER_ACCOUNT.key, filters });
}
