/**
 * The actions the Matrix sync loop dispatches (WFE-362, WFE-381), the room
 * route's `matrixFocused` (WFE-375, ./matrixSync) and the one reducer that
 * answers them. `matrixSynced` carries a `/sync` response for
 * the `matrix` slice (./matrixSync). `matrixMentions` carries the notifications
 * that response made, built in `src/matrix` (which this layer cannot import):
 * they join the account's notifications window and every open feed that has
 * the account's `notifications` source, as a fedi notification does, so the
 * unread count and highlight of those windows follow (./bufferUnread).
 */
import type { AppState } from './appState';
import { type BufferAction, bufferReducer } from './bufferActions';
import { type MatrixLabelsAction, applyLabels } from './bufferLabels';
import { type MatrixDecryptedAction, withDecrypted } from './matrixDecrypted';
import { type MatrixMembersAction, withFullMembers } from './matrixMembersAction';
import { type MatrixSliceAction, matrixReducer } from './matrixSync';
import { matrixSyncReducer } from './matrixUnread';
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
 * Every action of the Matrix sync loop, of a message the user sends (a local
 * echo, WFE-371), of a page of room history (WFE-370), of the room routes
 * (WFE-375: `matrixFocused`), of a room just joined or created (WFE-420), of a
 * room window naming its messages (WFE-385) and of a full member list
 * (WFE-390).
 */
export type MatrixAction =
  | MatrixSliceAction
  | MatrixMentionsAction
  | MatrixLabelsAction
  | MatrixMembersAction
  | MatrixDecryptedAction;

/** The action types of {@link MatrixAction}, every one of them by name. */
const MATRIX_ACTION_TYPES: Record<MatrixAction['type'], true> = {
  matrixSynced: true,
  matrixEcho: true,
  matrixMentions: true,
  matrixPaged: true,
  matrixFocused: true,
  matrixAwaited: true,
  matrixLabels: true,
  matrixMembers: true,
  matrixDecrypted: true,
};

/** Whether this action is one of the Matrix sync loop's, the echoes' or the room routes'. */
export function isMatrixAction<A extends { readonly type: string }>(
  action: A,
): action is Extract<A, MatrixAction> {
  return Object.hasOwn(MATRIX_ACTION_TYPES, action.type);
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
  if (action.type === 'matrixLabels') {
    return applyLabels(state, action);
  }
  if (action.type === 'matrixMembers') {
    return withFullMembers(state, action);
  }
  if (action.type === 'matrixDecrypted') {
    return withDecrypted(state, action);
  }
  if (action.type === 'matrixSynced') {
    return matrixSyncReducer(state, action);
  }
  if (action.type !== 'matrixMentions') {
    return matrixReducer(state, action);
  }
  return deliveries(state, action).reduce((next, step) => bufferReducer(next, step), state);
}
