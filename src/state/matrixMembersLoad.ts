/**
 * The full member list of a room (WFE-379): with lazy loading `/sync` sends
 * only the members the timeline needs, and `GET /rooms/{id}/members` brings
 * the rest. A `matrixMembersLoaded` action folds that answer into the room's
 * members model and marks it complete (`markComplete`); an answer for a room
 * the account is not in any more changes nothing.
 */
import { type MemberEvent, markComplete } from './matrixMembers';
import type { MatrixAccountState } from './matrixSync';

/** The full member list of one room arrived for an account. */
export type MatrixMembersLoadedAction = {
  readonly type: 'matrixMembersLoaded';
  readonly accountKey: string;
  readonly roomId: string;
  readonly events: readonly MemberEvent[];
};

/** The part of the app state this action changes. */
type MatrixSlice = { readonly matrix: ReadonlyMap<string, MatrixAccountState> };

/** The state with the room's members completed by {@link action}'s events. */
export function membersLoadedReducer<S extends MatrixSlice>(
  state: S,
  action: MatrixMembersLoadedAction,
): S {
  const account = state.matrix.get(action.accountKey);
  const room = account?.rooms.get(action.roomId);
  if (account === undefined || room === undefined) {
    return state;
  }
  const rooms = new Map(account.rooms).set(action.roomId, {
    ...room,
    members: markComplete(room.members, action.events),
  });
  return { ...state, matrix: new Map(state.matrix).set(action.accountKey, { ...account, rooms }) };
}
