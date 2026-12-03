/**
 * The `matrix` slice of the app state (WFE-362, docs/MATRIX.md): per account,
 * the joined rooms and the invites that `/sync` has delivered, held in the pure
 * room, timeline and members models, and the latest presence of each user
 * (`presence.events`, WFE-378). The sync loop (`src/matrix/syncEngine`)
 * dispatches one `matrixSynced` action per response. Only what the views need
 * lives here; the raw sections later code reads (`to_device`, `device_lists`,
 * key counts, `account_data`) go to the listeners of `src/matrix/syncEvents`
 * and never enter app state.
 */
import { NO_DIRECT_ROOMS, directRoomsAfter, sendsDirect } from './matrixDirect';
import { type MatrixEchoAction, withEchoChange } from './matrixEcho';
import { type MatrixFocusedAction, applyFocus } from './matrixFocus';
import { type MatrixPagedAction, applyPage } from './matrixPaging';
import { type MatrixAwaitedAction, pendingAfter, withAwaited } from './matrixPending';
import { applyPresenceEvents, type MatrixPresenceMap } from './matrixPresence';
import { applyStateEvents, createMatrixRoom, type MatrixRoomState } from './matrixRoom';
import { type MatrixRoom, applyJoinedRoom, emptyRoom } from './matrixSyncRoom';
import type { SyncResponse } from '../api/schemas/matrix/sync';

/** A room the user is invited to: what the stripped `invite_state` says of it. */
export type MatrixInvite = { readonly state: MatrixRoomState };

/** What `/sync` has told the app about one account's Matrix rooms. */
export type MatrixAccountState = {
  /** The joined rooms, by room id. */
  readonly rooms: ReadonlyMap<string, MatrixRoom>;
  /** The pending invites, by room id. */
  readonly invites: ReadonlyMap<string, MatrixInvite>;
  /** The ids of the rooms `m.direct` lists as direct messages. */
  readonly direct: ReadonlySet<string>;
  /** The latest presence of every user the homeserver has sent one for (WFE-378). */
  readonly presence: MatrixPresenceMap;
  /** The event a hash route pointed each room's window at (WFE-375), by room id: it is highlighted. */
  readonly focus: ReadonlyMap<string, string>;
  /** The rooms just joined or created that `/sync` has yet to list (WFE-420). */
  readonly pending: ReadonlySet<string>;
  /** Whether only a join made this entry: `/sync` has not answered yet. */
  readonly awaitingFirstSync: boolean;
};

/** An account with no rooms and no presence. */
const NO_MATRIX_ACCOUNT: MatrixAccountState = {
  rooms: new Map(),
  invites: new Map(),
  direct: NO_DIRECT_ROOMS,
  presence: new Map(),
  focus: new Map(),
  pending: new Set(),
  awaitingFirstSync: false,
};

/** One `/sync` response arrived for an account. */
export type MatrixSyncedAction = {
  readonly type: 'matrixSynced';
  readonly accountKey: string;
  readonly response: SyncResponse;
};

/** The actions that can make an account's entry: a response, a focused event or an awaited room. */
type EntryAction = MatrixSyncedAction | MatrixFocusedAction | MatrixAwaitedAction;

/** Every action of the `matrix` slice: those, a local echo (WFE-371) or a page of history (WFE-370). */
export type MatrixSliceAction = EntryAction | MatrixEchoAction | MatrixPagedAction;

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
  return {
    ...account,
    rooms,
    invites: invitesAfter(account.invites, response),
    direct: directRoomsAfter(account.direct, response.account_data.events),
    presence: applyPresenceEvents(account.presence, response.presence.events),
    pending: pendingAfter(account.pending, response),
    awaitingFirstSync: false,
  };
}

/** Whether {@link response} says anything about any room, anyone's presence, or the direct rooms. */
function touchesAccount(response: SyncResponse): boolean {
  const { join, invite, leave } = response.rooms;
  return (
    response.presence.events.length > 0 ||
    sendsDirect(response.account_data.events) ||
    [join, invite, leave].some((section) => Object.keys(section).length > 0)
  );
}

/** {@link state} with {@link change} made to one room of the account; the same state when the room is not known. */
function withRoomChange<S extends MatrixSlice>(
  state: S,
  action: { readonly accountKey: string; readonly roomId: string },
  change: (room: MatrixRoom) => MatrixRoom,
): S {
  const account = state.matrix.get(action.accountKey);
  const room = account?.rooms.get(action.roomId);
  if (account === undefined || room === undefined) {
    return state;
  }
  const rooms = new Map(account.rooms).set(action.roomId, change(room));
  return { ...state, matrix: new Map(state.matrix).set(action.accountKey, { ...account, rooms }) };
}

/** The account's entry (its first when {@link known} is not there) with {@link action} applied. */
function entryAfter(
  known: MatrixAccountState | undefined,
  action: EntryAction,
): MatrixAccountState {
  const account = known ?? NO_MATRIX_ACCOUNT;
  switch (action.type) {
    case 'matrixSynced':
      return applyResponse(account, action.response);
    case 'matrixFocused':
      return applyFocus(account, action);
    case 'matrixAwaited':
      return withAwaited(account, action.roomId, known === undefined);
  }
}

/**
 * The state with a `matrixSynced`, `matrixEcho`, `matrixPaged`,
 * `matrixFocused` or `matrixAwaited` action applied. An account's first
 * response always makes its entry, even an empty one, so an entry means
 * "`/sync` has answered" unless `awaitingFirstSync` says otherwise (a restored
 * room window tells a room not yet synced from one the user left by it);
 * later, the same state when a response names no room, presence or `m.direct`,
 * an awaited room is already there, or an echo or a page names a room that is
 * not known.
 */
export function matrixReducer<S extends MatrixSlice>(state: S, action: MatrixSliceAction): S {
  if (action.type === 'matrixEcho') {
    return withRoomChange(state, action, (room) => withEchoChange(room, action.change));
  }
  if (action.type === 'matrixPaged') {
    return withRoomChange(state, action, (room) => applyPage(room, action));
  }
  const known = state.matrix.get(action.accountKey);
  const answered = known?.awaitingFirstSync === false;
  if (action.type === 'matrixSynced' && answered && !touchesAccount(action.response)) {
    return state;
  }
  const next = entryAfter(known, action);
  return next === known
    ? state
    : { ...state, matrix: new Map(state.matrix).set(action.accountKey, next) };
}
