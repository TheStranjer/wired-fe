/**
 * The application's one reducer (AGENTS.md "Layout": src/state is the pure app
 * state, which the React context then puts in front of the shell). A command, a
 * hotkey and a click all ask for a transition here, so the shell holds one state
 * and one function that moves it: the window list, the accounts and the settings
 * turn over in ./appState, the scrollbacks in ./bufferActions, the one-line
 * slices in ./smallActions, the pane composers' drafts in ./composerActions
 * and their attachments in ./composerMedia. Which reducer owns which action is
 * spelled out type by type: the tables here and in ./smallActions have to name
 * every member of their action types to compile, and anything they do not name
 * goes to `coreReducer`, whose own switch is exhaustive — so a new action
 * cannot quietly find no home.
 */

import { type AppState, type CoreAction, coreReducer } from './appState';
import { bufferReducer, type BufferAction } from './bufferActions';
import { type ComposerAction, composerReducer, withLiveComposers } from './composerActions';
import { type ComposerMediaAction, composerMediaReducer } from './composerMedia';
import { type RestoreAction, restoreReducer } from './deskRestore';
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
import { type SmallAction, isSmallAction, smallReducer } from './smallActions';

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
  | ComposerAction
  | ComposerMediaAction;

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

/** The action types the composer reducer owns, every one of them by name. */
const COMPOSER_ACTION_TYPES: Record<ComposerAction['type'], true> = {
  composerEdit: true,
  composerAppend: true,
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

/** Move the app state along by one action; the same state when nothing changes. */
export function appReducer(state: AppState, action: AppAction): AppState {
  if (isBufferAction(action)) {
    return bufferReducer(state, withoutHidden(action));
  }
  if (isComposerAction(action)) {
    return composerReducer(state, action);
  }
  if (isComposerMediaAction(action)) {
    return composerMediaReducer(state, action);
  }
  if (isListAction(action)) {
    return listReducer(state, action);
  }
  if (action.type === 'restore') {
    return withLiveComposers(restoreReducer(state, action));
  }
  if (isSmallAction(action)) {
    return smallReducer(state, action);
  }
  if (action.type === 'openPlaced') {
    return withLiveComposers(placeReducer(state, action));
  }
  return withLiveComposers(coreReducer(state, action));
}

/** Whether this action belongs to the scrollbacks rather than to the rest of the app. */
function isBufferAction(action: AppAction): action is BufferAction {
  return Object.hasOwn(BUFFER_ACTION_TYPES, action.type);
}

/** Whether this action belongs to the pane composers' drafts. */
function isComposerAction(action: AppAction): action is ComposerAction {
  return Object.hasOwn(COMPOSER_ACTION_TYPES, action.type);
}

/** The action types the composer media reducer owns, every one of them by name. */
const COMPOSER_MEDIA_ACTION_TYPES: Record<ComposerMediaAction['type'], true> = {
  composerMediaAdd: true,
  composerMediaPatch: true,
  composerMediaRemove: true,
  composerMediaClear: true,
};

/** Whether this action belongs to the pane composers' attachments. */
function isComposerMediaAction(action: AppAction): action is ComposerMediaAction {
  return Object.hasOwn(COMPOSER_MEDIA_ACTION_TYPES, action.type);
}
