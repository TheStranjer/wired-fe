/**
 * The `matrix` slice of the app state (WFE-362, docs/MATRIX.md): per account,
 * the joined rooms and the invites that `/sync` has delivered, held in the pure
 * room, timeline and members models. The sync loop (`src/matrix/syncEngine`)
 * dispatches one `matrixSynced` action per response. Only what the views need
 * lives here; the raw sections later code reads (`to_device`, `device_lists`,
 * key counts, `account_data`) go to the listeners of `src/matrix/syncEvents`
 * and never enter app state.
 */
import { applyStateEvents, createMatrixRoom, type MatrixRoomState } from './matrixRoom';
import { type MatrixRoom, applyJoinedRoom, emptyRoom } from './matrixSyncRoom';
import type { SyncResponse } from '../api/schemas/matrix/sync';

/** A room the user is invited to: what the stripped `invite_state` says of it. */
type MatrixInvite = { readonly state: MatrixRoomState };

/** What `/sync` has told the app about one account's Matrix rooms. */
export type MatrixAccountState = {
  /** The joined rooms, by room id. */
  readonly rooms: ReadonlyMap<string, MatrixRoom>;
  /** The pending invites, by room id. */
  readonly invites: ReadonlyMap<string, MatrixInvite>;
};

/** An account with no rooms. */
const NO_MATRIX_ACCOUNT: MatrixAccountState = { rooms: new Map(), invites: new Map() };

/** One `/sync` response arrived for an account. */
export type MatrixSyncedAction = {
  readonly type: 'matrixSynced';
  readonly accountKey: string;
  readonly response: SyncResponse;
};

/** The part of the app state this slice owns. */
type MatrixSlice = { readonly matrix: ReadonlyMap<string, MatrixAccountState> };

/** The rooms with every one of {@link response}'s joined rooms applied. */
function joinedRooms(
  rooms: ReadonlyMap<string, MatrixRoom>,
  response: SyncResponse,
): ReadonlyMap<string, MatrixRoom> {
  const next = new Map(rooms);
  for (const [roomId, joined] of Object.entries(response.rooms.join)) {
    next.set(roomId, applyJoinedRoom(next.get(roomId) ?? emptyRoom(roomId), joined));
  }
  return next;
}

/** The invites after {@link response}: new ones in, and none for a room joined or left in it. */
function invitesAfter(
  invites: ReadonlyMap<string, MatrixInvite>,
  response: SyncResponse,
): ReadonlyMap<string, MatrixInvite> {
  const next = new Map(invites);
  for (const [roomId, invite] of Object.entries(response.rooms.invite)) {
    const state = applyStateEvents(createMatrixRoom(roomId), invite.invite_state.events);
    next.set(roomId, { state });
  }
  for (const roomId of [
    ...Object.keys(response.rooms.join),
    ...Object.keys(response.rooms.leave),
  ]) {
    next.delete(roomId);
  }
  return next;
}

/** The account with {@link response} applied. A room the user left is dropped. */
function applyResponse(account: MatrixAccountState, response: SyncResponse): MatrixAccountState {
  const rooms = new Map(joinedRooms(account.rooms, response));
  for (const roomId of Object.keys(response.rooms.leave)) {
    rooms.delete(roomId);
  }
  return { rooms, invites: invitesAfter(account.invites, response) };
}

/** Whether {@link response} says anything about any room. */
function touchesRooms(response: SyncResponse): boolean {
  const { join, invite, leave } = response.rooms;
  return [join, invite, leave].some((section) => Object.keys(section).length > 0);
}

/** The state with a `matrixSynced` action applied; the same state when the response names no room. */
export function matrixReducer<S extends MatrixSlice>(state: S, action: MatrixSyncedAction): S {
  if (!touchesRooms(action.response)) {
    return state;
  }
  const account = state.matrix.get(action.accountKey) ?? NO_MATRIX_ACCOUNT;
  const matrix = new Map(state.matrix).set(
    action.accountKey,
    applyResponse(account, action.response),
  );
  return { ...state, matrix };
}
