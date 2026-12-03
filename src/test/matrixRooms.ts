/**
 * Test scaffolding for the Matrix room list (WFE-368): `matrixSynced` actions
 * built from small descriptions of joined rooms, invites and the `m.direct`
 * account data, parsed through the real `/sync` schema so the slice is filled
 * the way the sync loop fills it.
 */
import * as v from 'valibot';

import { IDENTITY, matrixSetup } from './matrixSession';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';
import type { AppState } from '../state/appState';
import type { MatrixSyncedAction } from '../state/matrixSync';
import { appReducer } from '../state/reducer';
import { roomsWindowOpen } from '../state/roomsWindow';
import { windowId } from '../windows/model';

/** What a test says of a joined room. */
type RoomSpec = {
  readonly name?: string;
  /** `origin_server_ts` of the room's one message; no message when absent. */
  readonly at?: number;
  readonly unread?: number;
  readonly highlight?: number;
  /** The room its tombstone names as its replacement; no tombstone when absent. */
  readonly replacedBy?: string;
};

/** What a test says of an invite. */
type InviteSpec = {
  /** The room's name; the invite carries no name event when absent. */
  readonly name?: string;
  /** Who invited the user; the invite carries no member event when absent. */
  readonly inviter?: string;
  /** The display name in the inviter's own stripped member event; no such event when absent. */
  readonly inviterName?: string;
  /** `is_direct` in the user's member event; the content has none when absent. */
  readonly isDirect?: boolean;
};

/** What one test sync brings. */
export type RoomsSync = {
  readonly join?: Readonly<Record<string, RoomSpec>>;
  readonly invite?: Readonly<Record<string, InviteSpec>>;
  /** The room ids `m.direct` lists. */
  readonly direct?: readonly string[];
};

/** A room name state event sent by {@link sender}. */
function nameEvent(name: string, sender: string): Record<string, unknown> {
  return {
    event_id: `$name-${name}`,
    type: 'm.room.name',
    sender,
    state_key: '',
    content: { name },
  };
}

/** One message at {@link at}. */
function messageAt(at: number): Record<string, unknown> {
  return {
    event_id: `$at-${String(at)}`,
    type: 'm.room.message',
    sender: '@bob:wired.example',
    origin_server_ts: at,
    content: { msgtype: 'm.text', body: 'hi' },
  };
}

/** A tombstone state event that names {@link replacement} as the new room. */
function tombstoneEvent(replacement: string): Record<string, unknown> {
  return {
    event_id: '$tombstone',
    type: 'm.room.tombstone',
    sender: '@bob:wired.example',
    state_key: '',
    origin_server_ts: 1,
    content: { body: 'Moved', replacement_room: replacement },
  };
}

/** The state events of {@link spec}: its name and its tombstone, when it has them. */
function joinedState(spec: RoomSpec): Record<string, unknown>[] {
  const named =
    spec.name === undefined
      ? []
      : [{ ...nameEvent(spec.name, '@bob:wired.example'), origin_server_ts: 1 }];
  return spec.replacedBy === undefined ? named : [...named, tombstoneEvent(spec.replacedBy)];
}

/** The `rooms.join` entry of {@link spec}. */
function joinedEntry(spec: RoomSpec): Record<string, unknown> {
  return {
    state: { events: joinedState(spec) },
    timeline: { events: spec.at === undefined ? [] : [messageAt(spec.at)] },
    unread_notifications: {
      notification_count: spec.unread ?? 0,
      highlight_count: spec.highlight ?? 0,
    },
  };
}

/** The `rooms.invite` entry of {@link spec}: the stripped state the homeserver sends. */
function invitedEntry(spec: InviteSpec): Record<string, unknown> {
  const sender = spec.inviter ?? '@nobody:wired.example';
  const member = {
    type: 'm.room.member',
    sender,
    state_key: IDENTITY.userId,
    content: {
      membership: 'invite',
      ...(spec.isDirect === undefined ? {} : { is_direct: spec.isDirect }),
    },
  };
  const named = spec.name === undefined ? [] : [nameEvent(spec.name, sender)];
  const inviterEvent =
    spec.inviterName === undefined
      ? []
      : [
          {
            type: 'm.room.member',
            sender,
            state_key: sender,
            content: { membership: 'join', displayname: spec.inviterName },
          },
        ];
  return {
    invite_state: {
      events: [...named, ...inviterEvent, ...(spec.inviter === undefined ? [] : [member])],
    },
  };
}

/** Applies {@link entry} to every value of {@link record}. */
function mapValues<T>(
  record: Readonly<Record<string, T>> | undefined,
  entry: (value: T) => Record<string, unknown>,
): Record<string, Record<string, unknown>> {
  return Object.fromEntries(Object.entries(record ?? {}).map(([id, value]) => [id, entry(value)]));
}

/** The `matrixSynced` action of {@link accountKey} for {@link sync}. */
export function syncedRooms(accountKey: string, sync: RoomsSync): MatrixSyncedAction {
  const direct =
    sync.direct === undefined
      ? []
      : [{ type: 'm.direct', content: { '@bob:wired.example': sync.direct } }];
  const response = v.parse(SyncResponseSchema, {
    next_batch: 's1',
    rooms: {
      join: mapValues(sync.join, joinedEntry),
      invite: mapValues(sync.invite, invitedEntry),
    },
    account_data: { events: direct },
  });
  return { type: 'matrixSynced', accountKey, response };
}

/** A desk with lain signed in with Matrix, her rooms window open and {@link sync} delivered. */
export type RoomsDesk = {
  readonly state: AppState;
  readonly windowId: string;
  readonly accountKey: string;
};

/** Builds the {@link RoomsDesk} of {@link sync}; the instance is known to have Matrix unless {@link detected} says not. */
export function roomsDesk(sync: RoomsSync, detected = true): RoomsDesk {
  const { deps, key } = matrixSetup(detected);
  const open = roomsWindowOpen(key);
  const opened = appReducer(deps.getState(), { type: 'windows', action: open });
  return {
    state: appReducer(opened, syncedRooms(key, sync)),
    windowId: windowId(open.ref),
    accountKey: key,
  };
}
