/**
 * The application's one reducer (AGENTS.md "Layout": src/state is the pure app
 * state, which the React context then puts in front of the shell). A command, a
 * hotkey and a click all ask for a transition here, so the shell holds one state
 * and one function that moves it: the window list, the accounts and the settings
 * turn over in ./appState, the scrollbacks in ./bufferActions, the one-line
 * slices in ./smallActions, the pane composers' drafts in ./composerActions,
 * their attachments in ./composerMedia and what is new to the reader in
 * ./attention. Which reducer owns which action is spelled out type by type: the
 * tables here, in ./smallActions and in ./attention have to name every member
 * of their action types to compile, and anything they do not name goes to
 * `coreReducer`, whose own switch is exhaustive — so a new action
 * cannot quietly find no home.
 */

import { type AppState, type CoreAction, coreReducer } from './appState';
import { type FreshAction, freshReducer, isFreshAction, withAttendedRead } from './attention';
import { bufferReducer, type BufferAction } from './bufferActions';
import { type ComposerAction, composerReducer, sweptComposers } from './composerActions';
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
  | ComposerAction
  | ComposerMediaAction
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

/** The action types the composer reducer owns, every one of them by name. */
const COMPOSER_ACTION_TYPES: Record<ComposerAction['type'], true> = {
  composerEdit: true,
  composerAppend: true,
  composerOpened: true,
  composerDiscard: true,
  composerSent: true,
  draftsKept: true,
};

/** What the follows, follow requests and scheduled windows' lists take. */
function listReducer(
  state: AppState,
  action: FollowAction | FollowRequestAction | ScheduledAction,
): AppState {
  return isFollowRequestAction(action)
    ? followRequestReducer(state, action)
    : applyListAction(state, action);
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
  if (isComposerAction(action)) {
    return composerReducer(state, action);
  }
  if (isComposerMediaAction(action)) {
    return composerMediaReducer(state, action);
  }
  if (
    action.type === 'followPages' ||
    action.type === 'scheduled' ||
    isFollowRequestAction(action)
  ) {
    return listReducer(state, action);
  }
  if (action.type === 'restore') {
    return sweptComposers(state, restoreReducer(state, action));
  }
  if (isSmallAction(action)) {
    return smallReducer(state, action);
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
