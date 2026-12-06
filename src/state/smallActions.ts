/**
 * The app's small actions: sign-in, a saved profile, anonymous refusal, sync,
 * alerts, the notification relist, the reader's filters, the account picker, the
 * start menu, the language list, the report dialog, `/place`, the unread counts,
 * post languages, the catch-up signals and the lists. Each is a one-line
 * transition into its own slice; ./reducer hands them here as one group.
 * {@link SMALL_ACTION_TYPES} has to name every member of {@link SmallAction}
 * for this file to compile, and the switches behind {@link smallReducer} are
 * exhaustive, so a new small action cannot quietly find no home.
 */

import { type AccountPickAction, accountPickReducer } from './accountPick';
import { type AccountUpdatedAction, accountUpdatedReducer } from './accountUpdated';
import { type AlertAction, withAlertDismissed } from './alerts';
import { type AnonRefusalAction, anonRefusalReducer } from './anonRefusal';
import type { AppState } from './appState';
import { applyCatchUpSignal } from './catchUpActions';
import type { CatchUpSignalAction } from './catchUpSignal';
import { type FilterAction, filterReducer, isFilterAction } from './filterState';
import { type LanguageMenuAction, languageMenuReducer } from './languageMenu';
import { isListsAction, type ListsAction, listsReducer } from './lists';
import { type RelistAction, relistReducer } from './notificationFilter';
import { type PlaceRequestAction, placeRequestReducer } from './placeRequest';
import { type PostLanguageAction, postLanguageReducer } from './postLanguage';
import { type RecipientListAction, recipientListReducer } from './recipientList';
import { type ReportAction, reportReducer } from './report';
import { type SignInAction, signInReducer } from './signIn';
import { type StartMenuAction, startMenuReducer } from './startMenu';
import { type SyncAction, syncReducer } from './syncStatus';
import { isUnreadAction, type UnreadAction, unreadReducer } from './unreadCounts';

/** The sign-in, saved profile, sync, alert, relist, filter, account picker, start menu, language list, report, `/place`, unread count, post language, catch-up signal and lists actions: each a one-line transition, handled by {@link smallReducer}. */
export type SmallAction =
  | SignInAction
  | AccountUpdatedAction
  | AnonRefusalAction
  | SyncAction
  | AlertAction
  | RelistAction
  | FilterAction
  | AccountPickAction
  | StartMenuAction
  | LanguageMenuAction
  | RecipientListAction
  | ReportAction
  | UnreadAction
  | PostLanguageAction
  | CatchUpSignalAction
  | PlaceRequestAction
  | ListsAction;

/** The action types of {@link SmallAction}, every one of them by name. */
const SMALL_ACTION_TYPES: Record<SmallAction['type'], true> = {
  signedIn: true,
  accountUpdated: true,
  anonRefused: true,
  anonHandled: true,
  sync: true,
  syncUnsupported: true,
  dismissAlert: true,
  relist: true,
  filters: true,
  toggleFiltered: true,
  openAccountPick: true,
  closeAccountPick: true,
  startMenu: true,
  languageMenu: true,
  recipientList: true,
  report: true,
  unreadCounted: true,
  unreadArrived: true,
  unreadRead: true,
  streamStatus: true,
  postLanguagePreferred: true,
  postLanguagePicked: true,
  catchUpSignal: true,
  placeRequest: true,
  lists: true,
  askListDelete: true,
  listMembership: true,
};

/** Whether this action is one of the small slices' (sign-in, sync, alerts, filters, account picker, unread counts, lists). */
export function isSmallAction(action: { readonly type: string }): action is SmallAction {
  return Object.hasOwn(SMALL_ACTION_TYPES, action.type);
}

/** The account picker, start menu, language list, report dialog and `/place` actions. */
type MenuAction =
  AccountPickAction | StartMenuAction | LanguageMenuAction | ReportAction | PlaceRequestAction;

/** The action types of {@link MenuAction}. */
const MENU_ACTION_TYPES: ReadonlySet<string> = new Set([
  'openAccountPick',
  'closeAccountPick',
  'startMenu',
  'languageMenu',
  'report',
  'placeRequest',
]);

/** Whether this small action opens or closes a menu or dialog. */
function isMenuAction(action: SmallAction): action is MenuAction {
  return MENU_ACTION_TYPES.has(action.type);
}

/** The transition of one {@link MenuAction}. */
function menuReducer(state: AppState, action: MenuAction): AppState {
  switch (action.type) {
    case 'report':
      return reportReducer(state, action);
    case 'placeRequest':
      return placeRequestReducer(state, action);
    case 'openAccountPick':
    case 'closeAccountPick':
      return accountPickReducer(state, action);
    case 'startMenu':
      return startMenuReducer(state, action);
    case 'languageMenu':
      return languageMenuReducer(state, action);
  }
}

/** The sign-in, saved profile, anonymous refusal and post language actions: the accounts'. */
type AccountAction = SignInAction | AccountUpdatedAction | AnonRefusalAction | PostLanguageAction;

/** The action types of {@link AccountAction}. */
const ACCOUNT_ACTION_TYPES: ReadonlySet<string> = new Set([
  'signedIn',
  'accountUpdated',
  'anonRefused',
  'anonHandled',
  'postLanguagePreferred',
  'postLanguagePicked',
]);

/** Whether this small action is one of the accounts'. */
function isAccountAction(action: SmallAction): action is AccountAction {
  return ACCOUNT_ACTION_TYPES.has(action.type);
}

/** The transition of one {@link AccountAction}. */
function accountReducer(state: AppState, action: AccountAction): AppState {
  switch (action.type) {
    case 'signedIn':
      return signInReducer(state, action);
    case 'accountUpdated':
      return accountUpdatedReducer(state, action);
    case 'anonRefused':
    case 'anonHandled':
      return anonRefusalReducer(state, action);
    case 'postLanguagePreferred':
    case 'postLanguagePicked':
      return postLanguageReducer(state, action);
  }
}

/** The transition of one {@link SmallAction}. */
export function smallReducer(state: AppState, action: SmallAction): AppState {
  if (isUnreadAction(action)) {
    return unreadReducer(state, action);
  }
  if (isMenuAction(action)) {
    return menuReducer(state, action);
  }
  if (isAccountAction(action)) {
    return accountReducer(state, action);
  }
  if (isFilterAction(action)) {
    return filterReducer(state, action);
  }
  return isListsAction(action) ? listsReducer(state, action) : sliceReducer(state, action);
}

/** The small actions that are no menu's, account's, filter's, unread count's or list's. */
type SliceAction = Exclude<
  SmallAction,
  MenuAction | AccountAction | FilterAction | UnreadAction | ListsAction
>;

/** The transition of one {@link SliceAction}. */
function sliceReducer(state: AppState, action: SliceAction): AppState {
  switch (action.type) {
    case 'sync':
    case 'syncUnsupported':
      return syncReducer(state, action);
    case 'dismissAlert':
      return withAlertDismissed(state);
    case 'relist':
      return relistReducer(state, action);
    case 'recipientList':
      return recipientListReducer(state, action);
    case 'catchUpSignal':
      return applyCatchUpSignal(state, action.signal);
  }
}
