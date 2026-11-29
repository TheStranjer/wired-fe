/**
 * What the sync loop dispatches for one `/sync` response (WFE-362): the one
 * `matrixSynced` action, then a warning line in the status window for every
 * room `SyncResponseSchema` had to leave out (`dropped_rooms`). It sits beside
 * the `matrix` slice because the status window is a `src/windows` matter, which
 * `src/matrix` does not import.
 */
import { type PrintAction, printAction } from './appState';
import type { MatrixSyncedAction } from './matrixSync';
import type { SyncResponse } from '../api/schemas/matrix/sync';
import { STATUS_WINDOW_ID } from '../windows/model';

/** The actions for {@link response}, in the order they are dispatched. */
export function syncActions(
  accountKey: string,
  response: SyncResponse,
): readonly (MatrixSyncedAction | PrintAction)[] {
  const dropped = response.dropped_rooms.map((room) =>
    printAction(STATUS_WINDOW_ID, 'warn', room.message),
  );
  return [{ type: 'matrixSynced', accountKey, response }, ...dropped];
}
