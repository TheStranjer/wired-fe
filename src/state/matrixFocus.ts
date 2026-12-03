/**
 * Pointing a room window at one event (WFE-375): the `matrixFocused` action of
 * the `matrix` slice (./matrixSync) and what it does to an account.
 */
import { applyContext } from './matrixContext';
import type { MatrixAccountState } from './matrixSync';
import { emptyRoom } from './matrixSyncRoom';
import type { EventContext } from '../api/matrix/context';

/**
 * A hash route pointed a room's window at one event (WFE-375): it is the
 * room's highlighted event, and the events `context` holds around it, when it
 * was fetched, join the room's timeline.
 */
export type MatrixFocusedAction = {
  readonly type: 'matrixFocused';
  readonly accountKey: string;
  readonly roomId: string;
  readonly eventId: string;
  readonly context: EventContext | null;
};

/**
 * The account with the action's room highlighting its event and its context,
 * when there is one, merged into the room: a room `/sync` has not delivered
 * yet starts from the empty room, which the sync then fills.
 */
export function applyFocus(
  account: MatrixAccountState,
  focus: MatrixFocusedAction,
): MatrixAccountState {
  const { roomId, eventId, context } = focus;
  const rooms = new Map(account.rooms);
  if (context !== null) {
    rooms.set(roomId, applyContext(rooms.get(roomId) ?? emptyRoom(roomId), context));
  }
  return { ...account, rooms, focus: new Map(account.focus).set(roomId, eventId) };
}
