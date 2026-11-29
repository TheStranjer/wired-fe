/**
 * The signed-in Matrix room window the room tests share (AGENTS.md
 * "Testing"): lain's account with a Matrix identity, an optional `/sync`
 * response that delivers {@link ROOM_ID}, and one `room` window opened on it,
 * all built through the real reducers so a view sees what the app would have
 * shown it. Event builders say only what matters to a test.
 */
import * as v from 'valibot';

import { MATRIX_PROFILE } from './matrixSession';
import { type StoredAccount, accountKey } from '../accounts/accountStore';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';
import { type AppState, initialAppState } from '../state/appState';
import type { MatrixRoom } from '../state/matrixSyncRoom';
import { type AppAction, appReducer } from '../state/reducer';
import { openRoom } from '../state/roomWindow';
import { windowId } from '../windows/model';

const ORIGIN = 'https://wired.example';

/** lain's Matrix user id. */
export const ME = '@lain:wired.example';

/** lain's account, with its Matrix identity. */
export const ACCOUNT: StoredAccount = {
  key: accountKey(ORIGIN, '1'),
  origin: ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
  matrix: { userId: ME, deviceId: 'ABCDEFGHIJ' },
};

/** The room every room test opens. */
export const ROOM_ID = '!room:wired.example';

/** The id of the window that shows {@link ROOM_ID} for {@link ACCOUNT}. */
export const ROOM_WINDOW = windowId({ kind: 'room', accountKey: ACCOUNT.key, target: ROOM_ID });

/** A raw event of {@link type} from lain, its fields in the wire's form. */
export function wireEvent(
  id: string,
  type: string,
  content: Record<string, unknown>,
): Record<string, unknown> {
  return {
    event_id: id,
    type,
    sender: ME,
    origin_server_ts: Date.UTC(2026, 0, 2, 23, 4),
    content,
  };
}

/** A text message event. */
export function textEvent(id: string, body: string, sender = ME): Record<string, unknown> {
  return { ...wireEvent(id, 'm.room.message', { msgtype: 'm.text', body }), sender };
}

/** A state event of {@link type} with the empty state key. */
export function stateEvent(
  id: string,
  type: string,
  content: Record<string, unknown>,
): Record<string, unknown> {
  return { ...wireEvent(id, type, content), state_key: '' };
}

/** A member event: {@link userId} is in the room as {@link name}. */
export function memberEvent(userId: string, name: string): Record<string, unknown> {
  const content = { membership: 'join', displayname: name };
  return { ...wireEvent(`$m-${userId}`, 'm.room.member', content), state_key: userId };
}

/** An ephemeral `m.typing` event: {@link userIds} are typing. */
export function typingEvent(...userIds: readonly string[]): Record<string, unknown> {
  return { type: 'm.typing', content: { user_ids: userIds } };
}

/** What `/sync` says of {@link ROOM_ID}: its state events, timeline events, whether the timeline skipped some, and its ephemeral events. */
export type RoomSync = {
  readonly state: readonly Record<string, unknown>[];
  readonly timeline: readonly Record<string, unknown>[];
  readonly limited: boolean;
  /** The `prev_batch` token of the timeline; `p1` when omitted. */
  readonly prevBatch?: string;
  /** Its `unread_notifications`, when the response carries them. */
  readonly counts?: { readonly notification: number; readonly highlight: number };
  /** Its `ephemeral` events, e.g. read receipts. */
  readonly ephemeral?: readonly Record<string, unknown>[];
  /** Its `account_data` events, e.g. `m.fully_read`. */
  readonly accountData?: readonly Record<string, unknown>[];
};

/** A `/sync` of {@link ROOM_ID} that says only {@link parts}. */
export function roomSync(parts: Partial<RoomSync>): RoomSync {
  return { state: [], timeline: [], limited: false, ephemeral: [], ...parts };
}

/** An `m.receipt` event: {@link users} (Matrix user ids) have read {@link eventId}. */
export function receiptEvent(eventId: string, users: readonly string[]): Record<string, unknown> {
  const read = Object.fromEntries(users.map((user) => [user, { ts: 1 }]));
  return { type: 'm.receipt', content: { [eventId]: { 'm.read': read } } };
}

/** An `m.fully_read` account data event on {@link eventId}. */
export function fullyReadEvent(eventId: string): Record<string, unknown> {
  return { type: 'm.fully_read', content: { event_id: eventId } };
}

/** The action that delivers {@link sync}, a response to the account's request. */
export function roomSynced(sync: RoomSync): AppAction {
  const room = {
    state: { events: sync.state },
    timeline: { events: sync.timeline, limited: sync.limited, prev_batch: sync.prevBatch ?? 'p1' },
    ephemeral: { events: sync.ephemeral ?? [] },
    account_data: { events: sync.accountData ?? [] },
    ...(sync.counts === undefined
      ? {}
      : {
          unread_notifications: {
            notification_count: sync.counts.notification,
            highlight_count: sync.counts.highlight,
          },
        }),
  };
  const response = v.parse(SyncResponseSchema, {
    next_batch: 's1',
    rooms: { join: { [ROOM_ID]: room } },
  });
  return { type: 'matrixSynced', accountKey: ACCOUNT.key, response };
}

/** The app state with lain signed in, every one of {@link syncs} delivered in order, and the room window open and active. */
export function roomDesk(...syncs: readonly RoomSync[]): AppState {
  const signedIn = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [ACCOUNT],
    activeKey: ACCOUNT.key,
  });
  const profiled = appReducer(signedIn, { type: 'profile', profile: MATRIX_PROFILE });
  const delivered = syncs.map(roomSynced).reduce(appReducer, profiled);
  return appReducer(delivered, openRoom(ACCOUNT.key, ROOM_ID, 'here'));
}

/** The room {@link ROOM_ID} as {@link state} holds it; throws when `/sync` has not delivered it. */
export function syncedRoom(state: AppState): MatrixRoom {
  const room = state.matrix.get(ACCOUNT.key)?.rooms.get(ROOM_ID);
  if (room === undefined) {
    throw new Error('the room was not synced');
  }
  return room;
}
