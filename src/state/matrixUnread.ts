/**
 * The unread state of room windows (WFE-377): when a `/sync` response carries
 * a joined room's `unread_notifications`, the room's window takes the server's
 * `notification_count` as its unread count and `highlight_count` above zero as
 * its highlight, so the status line (`2:room(3)*`) and the rooms list, which
 * reads the same counts off the room, agree. A window on screen has nothing
 * unread: it is the one the user is reading. Pure.
 */
import type { AppState } from './appState';
import { isVisible } from './layoutSync';
import { type MatrixSyncedAction, matrixReducer } from './matrixSync';
import { type WindowsState, windowId } from '../windows/model';
import { windowsReducer } from '../windows/reducer';

/** The windows of {@link state} with the window of room {@link roomId} counting what the server says is unread in it. */
function withRoomCounts(state: AppState, accountKey: string, roomId: string): WindowsState {
  const id = windowId({ kind: 'room', accountKey, target: roomId });
  const room = state.matrix.get(accountKey)?.rooms.get(roomId);
  const cleared = windowsReducer(state.windows, { type: 'markRead', id });
  if (room === undefined || isVisible(state.layout, id)) {
    return cleared;
  }
  return windowsReducer(cleared, {
    type: 'markUnread',
    id,
    count: room.notificationCount,
    highlight: room.highlightCount > 0,
  });
}

/**
 * The state with a `matrixSynced` action applied, and each room window whose
 * room the response gave unread counts for holding those counts.
 */
export function matrixSyncReducer(state: AppState, action: MatrixSyncedAction): AppState {
  const next = matrixReducer(state, action);
  const counted = Object.entries(action.response.rooms.join)
    .filter(([, joined]) => joined.unread_notifications !== undefined)
    .map(([roomId]) => roomId);
  if (next === state || counted.length === 0) {
    return next;
  }
  const windows = counted.reduce(
    (acc, roomId) => withRoomCounts({ ...next, windows: acc }, action.accountKey, roomId),
    next.windows,
  );
  return windows === next.windows ? next : { ...next, windows };
}
