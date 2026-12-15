/**
 * The application's one reducer (AGENTS.md "Layout": src/state is the pure app
 * state, which the React context then puts in front of the shell). A command, a
 * hotkey and a click all ask for a transition here, so the shell holds one state
 * and one function that moves it: the window list, the accounts and the settings
 * turn over in ./appState, the scrollbacks in ./bufferActions, the per-window
 * drafts (composers, their attachments, scrobble forms) in ./draftActions, the
 * small one-line slices in ./smallActions and what is new to the reader in
 * ./attention. Which reducer owns which action is spelled out type by type: the
 * table below (and those in ./draftActions, ./smallActions and ./attention) has
 * to name every member of its action type to compile, and anything they do not
 * name goes to `coreReducer`, whose own switch is exhaustive — so a new action
 * cannot quietly find no home.
 */

import { type AppState, type CoreAction, coreReducer } from './appState';
import { type FreshAction, freshReducer, isFreshAction, withAttendedRead } from './attention';
import { bufferReducer, type BufferAction } from './bufferActions';
import { sweptComposers } from './composerActions';
import { type ConnectedConsentAction, connectedConsentReducer } from './connectedConsent';
import {
  type DefaultTimelinePendingAction,
  defaultTimelinePendingReducer,
} from './defaultTimelinePending';
import { type RestoreAction, restoreReducer } from './deskRestore';
import { type DraftAction, draftReducer, isDraftAction } from './draftActions';
import { withoutHidden } from './filterHide';
import type { FollowAction } from './followActions';
import {
  type FollowRequestAction,
  followRequestReducer,
  isFollowRequestAction,
} from './followRequests';
import { type PlaceAction, placeReducer } from './placeAction';
import { type ReactionAccountsAction, applyReactionAccounts } from './reactionActions';
import { type ScheduledAction, applyListAction } from './scheduledActions';
import { type ShowLessAction, showLessReducer } from './showLess';
import { type SmallAction, isSmallAction, smallReducer } from './smallActions';

/** What the Connected slices take: the accounts' consent, and posts asked to be shown less. */
type ConnectedAction = ConnectedConsentAction | ShowLessAction;

/** One thing that can happen to the application as a whole. */
export type AppAction =
  | CoreAction
  | RestoreAction
  | SmallAction
  | PlaceAction
  | FollowRequestAction
  | BufferAction
  | FollowAction
  | ScheduledAction
  | ReactionAccountsAction
  | ConnectedAction
  | DefaultTimelinePendingAction
  | DraftAction
  | FreshAction;

/** The action types the buffer reducer owns, every one of them by name. */
const BUFFER_ACTION_TYPES: Record<BufferAction['type'], true> = {
  statuses: true,
  notifications: true,
  listens: true,
  feed: true,
  feedLive: true,
  statusUpdated: true,
  statusDeleted: true,
  select: true,
  selectRelative: true,
  selectEdge: true,
  toggleReveal: true,
  load: true,
  requestOlder: true,
  catchUp: true,
};

/** An action for the list a follows, engagement, follow requests or scheduled window holds. */
type ListAction = FollowAction | FollowRequestAction | ScheduledAction | ReactionAccountsAction;

/** The action types of {@link ListAction}, every one of them by name. */
const LIST_ACTION_TYPES: Record<ListAction['type'], true> = {
  followPages: true,
  followRequestAnswered: true,
  followRequestsPage: true,
  scheduled: true,
  reactionAccounts: true,
};

/** Whether this action belongs to one of those lists. */
function isListAction(action: AppAction): action is ListAction {
  return Object.hasOwn(LIST_ACTION_TYPES, action.type);
}

/** What the lists of those windows take. */
function listReducer(state: AppState, action: ListAction): AppState {
  if (action.type === 'reactionAccounts') {
    return applyReactionAccounts(state, action);
  }
  return isFollowRequestAction(action)
    ? followRequestReducer(state, action)
    : applyListAction(state, action);
}

/** Whether this action belongs to one of the Connected slices. */
function isConnectedAction(action: AppAction): action is ConnectedAction {
  return action.type === 'connectedConsent' || action.type === 'showLess';
}

/** What those slices take. */
function connectedReducer(state: AppState, action: ConnectedAction): AppState {
  return action.type === 'showLess'
    ? showLessReducer(state, action)
    : connectedConsentReducer(state, action);
}

/**
 * Move the app state along by one action; the same state when nothing changes.
 * Whatever moved, the window now attended loses its "new" divider (./attention).
 */
export function appReducer(state: AppState, action: AppAction): AppState {
  return withAttendedRead(
    isFreshAction(action) ? freshReducer(state, action) : routeAction(state, action),
  );
}

/** Hand {@link action} to the reducer that owns it. */
function routeAction(state: AppState, action: Exclude<AppAction, FreshAction>): AppState {
  if (isBufferAction(action)) {
    return bufferReducer(state, withoutHidden(action));
  }
  if (isDraftAction(action)) {
    return draftReducer(state, action);
  }
  if (isListAction(action)) {
    return listReducer(state, action);
  }
  if (action.type === 'restore') {
    return sweptComposers(state, restoreReducer(state, action));
  }
  if (isSmallAction(action)) {
    return smallReducer(state, action);
  }
  if (isConnectedAction(action)) {
    return connectedReducer(state, action);
  }
  if (action.type === 'defaultTimelinePending') {
    return defaultTimelinePendingReducer(state, action);
  }
  if (action.type === 'openPlaced') {
    return sweptComposers(state, placeReducer(state, action));
  }
  return sweptComposers(state, coreReducer(state, action));
}

/** Whether this action belongs to the scrollbacks rather than to the rest of the app. */
function isBufferAction(action: AppAction): action is BufferAction {
  return Object.hasOwn(BUFFER_ACTION_TYPES, action.type);
}
