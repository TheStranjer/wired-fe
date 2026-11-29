/**
 * The action that carries the full member list of one Matrix room, fetched
 * with `GET /rooms/{id}/members` (WFE-390): lazy loading leaves the roster
 * from `/sync` partial, and the encrypted-send path needs everyone.
 */
import { markComplete } from './matrixMembers';
import { applyStateEvents } from './matrixRoom';
import type { MatrixAccountState } from './matrixSync';
import type { ClientEvent } from '../api/matrix/event';

/** The full `m.room.member` list of a room arrived. */
export type MatrixMembersAction = {
  readonly type: 'matrixMembers';
  readonly accountKey: string;
  readonly roomId: string;
  readonly events: readonly ClientEvent[];
};

/**
 * The state with {@link action}'s list folded into the room's members (marked
 * complete) and member state events; the same state when the room is not known.
 */
export function withFullMembers<
  S extends { readonly matrix: ReadonlyMap<string, MatrixAccountState> },
>(state: S, action: MatrixMembersAction): S {
  const account = state.matrix.get(action.accountKey);
  const room = account?.rooms.get(action.roomId);
  if (account === undefined || room === undefined) {
    return state;
  }
  const full = {
    ...room,
    state: applyStateEvents(room.state, action.events),
    members: markComplete(room.members, action.events),
  };
  const rooms = new Map(account.rooms).set(action.roomId, full);
  return { ...state, matrix: new Map(state.matrix).set(action.accountKey, { ...account, rooms }) };
}
