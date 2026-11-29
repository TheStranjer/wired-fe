/**
 * The two actions the Matrix sync loop dispatches (WFE-362, WFE-381) and the
 * one reducer that answers both. `matrixSynced` carries a `/sync` response for
 * the `matrix` slice (./matrixSync). `matrixMentions` carries the notifications
 * that response made, built in `src/matrix` (which this layer cannot import):
 * they join the account's notifications window and every open feed that has
 * the account's `notifications` source, as a fedi notification does, so the
 * unread count and highlight of those windows follow (./bufferUnread).
 */
import type { AppState } from './appState';
import { type BufferAction, bufferReducer } from './bufferActions';
import type { MatrixEchoAction } from './matrixEcho';
import { type MatrixMembersLoadedAction, membersLoadedReducer } from './matrixMembersLoad';
import type { MatrixPagedAction } from './matrixPaging';
import { type MatrixSyncedAction, matrixReducer } from './matrixSync';
import { notificationsWindowOf } from './notificationsWindow';
import { liveFeedActions } from './streamFeeds';
import type { Notification } from '../api/schemas/notification';

/** Notifications made by the messages of one `/sync` response, oldest first. */
export type MatrixMentionsAction = {
  readonly type: 'matrixMentions';
  readonly accountKey: string;
  readonly notifications: readonly Notification[];
};

/**
 * An action of the Matrix sync loop, of a message the user sends (a local
 * echo, WFE-371), of a page of room history (WFE-370), or the full member list
 * of a room (WFE-379).
 */
export type MatrixAction =
  | MatrixSyncedAction
  | MatrixEchoAction
  | MatrixMentionsAction
  | MatrixPagedAction
  | MatrixMembersLoadedAction;

/** The action types of {@link MatrixAction}. */
const MATRIX_ACTION_TYPES: ReadonlySet<string> = new Set([
  'matrixSynced',
  'matrixEcho',
  'matrixMentions',
  'matrixPaged',
  'matrixMembersLoaded',
]);

/** Whether {@link action} is one of the Matrix actions. */
export function isMatrixAction<A extends { readonly type: string }>(
  action: A,
): action is Extract<A, MatrixAction> {
  return MATRIX_ACTION_TYPES.has(action.type);
}

/** What the notifications of {@link action} do: the account's own window takes them as a page, the feeds one by one. */
function deliveries(state: AppState, action: MatrixMentionsAction): readonly BufferAction[] {
  const shown = notificationsWindowOf(state, action.accountKey);
  const page: BufferAction[] =
    shown === null
      ? []
      : [
          {
            type: 'notifications',
            windowId: shown.id,
            notifications: action.notifications.toReversed(),
            where: 'newer',
          },
        ];
  const live = action.notifications.flatMap((notification) =>
    liveFeedActions(state, action.accountKey, { kind: 'notification', stream: [], notification }),
  );
  return [...page, ...live];
}

/** The state with a Matrix action applied; the same state when it changes nothing. */
export function matrixActionReducer(state: AppState, action: MatrixAction): AppState {
  if (action.type === 'matrixMembersLoaded') {
    return membersLoadedReducer(state, action);
  }
  if (action.type !== 'matrixMentions') {
    return matrixReducer(state, action);
  }
  return deliveries(state, action).reduce((next, step) => bufferReducer(next, step), state);
}
