/**
 * The `GET /v3/sync` response (client-server API `sync.yaml`) as a valibot
 * schema (decision 7). Every event keeps its raw object (`syncEvents.ts`). One
 * malformed room never rejects the response: it is left out, and a client
 * message describing it comes back in `dropped_rooms`, for the sync loop to
 * print into the status window (this layer cannot reach the window state).
 */
import * as v from 'valibot';

import { SyncEventSchema, describeIssue, optionalBatchOf } from './syncEvents';
import { InvitedRoomSchema, JoinedRoomSchema, KnockedRoomSchema, LeftRoomSchema } from './syncRoom';
import { t } from '../../../i18n/translate';

/** Which `rooms` section a room came from. */
export type RoomSection = 'join' | 'invite' | 'leave' | 'knock';

/** A room left out of the response, with the client message that says why. */
export type DroppedRoom = {
  readonly roomId: string;
  readonly section: RoomSection;
  readonly message: string;
};

/** The sections of `rooms`, each room still unparsed. */
const RawRoomsSchema = v.optional(
  v.object({
    join: v.optional(v.record(v.string(), v.unknown()), () => ({})),
    invite: v.optional(v.record(v.string(), v.unknown()), () => ({})),
    leave: v.optional(v.record(v.string(), v.unknown()), () => ({})),
    knock: v.optional(v.record(v.string(), v.unknown()), () => ({})),
  }),
  () => ({ join: {}, invite: {}, leave: {}, knock: {} }),
);

/** `device_lists`: the users whose device list changed, and those no room shares with the user any more. */
const DeviceListsSchema = v.object({
  changed: v.optional(v.array(v.string()), () => []),
  left: v.optional(v.array(v.string()), () => []),
});

/** The response with `rooms` not yet parsed. */
const ShapeSchema = v.object({
  next_batch: v.string(),
  rooms: RawRoomsSchema,
  presence: optionalBatchOf(SyncEventSchema),
  account_data: optionalBatchOf(SyncEventSchema),
  to_device: optionalBatchOf(SyncEventSchema),
  device_lists: v.optional(DeviceListsSchema, () => ({ changed: [], left: [] })),
  device_one_time_keys_count: v.optional(v.record(v.string(), v.number()), () => ({})),
  device_unused_fallback_key_types: v.optional(v.array(v.string()), () => []),
});

/** The rooms of one section that parsed, by room id, and the ones that did not. */
type Parsed<TRoom> = {
  readonly rooms: Readonly<Record<string, TRoom>>;
  readonly dropped: readonly DroppedRoom[];
};

/** Parse every room of {@link raw} against {@link schema}; a room that fails is dropped with a message. */
function parseSection<TRoom>(
  section: RoomSection,
  schema: v.GenericSchema<unknown, TRoom>,
  raw: Readonly<Record<string, unknown>>,
): Parsed<TRoom> {
  const rooms: Record<string, TRoom> = {};
  const dropped: DroppedRoom[] = [];
  for (const [roomId, value] of Object.entries(raw)) {
    const parsed = v.safeParse(schema, value);
    if (parsed.success) {
      rooms[roomId] = parsed.output;
    } else {
      const reason = describeIssue(parsed.issues[0]);
      dropped.push({
        roomId,
        section,
        message: t('api.matrix_room_dropped', { section, room: roomId, reason }),
      });
    }
  }
  return { rooms, dropped };
}

/** The response, its rooms parsed one by one. */
const SyncSchema = v.pipe(
  ShapeSchema,
  v.transform(({ rooms, ...rest }) => {
    const join = parseSection('join', JoinedRoomSchema, rooms.join);
    const invite = parseSection('invite', InvitedRoomSchema, rooms.invite);
    const leave = parseSection('leave', LeftRoomSchema, rooms.leave);
    const knock = parseSection('knock', KnockedRoomSchema, rooms.knock);
    return {
      ...rest,
      rooms: { join: join.rooms, invite: invite.rooms, leave: leave.rooms, knock: knock.rooms },
      dropped_rooms: [...join.dropped, ...invite.dropped, ...leave.dropped, ...knock.dropped],
    };
  }),
);

/** The `/sync` response schema: unknown JSON in, the typed {@link SyncResponse} out. */
export const SyncResponseSchema: v.GenericSchema<unknown, SyncResponse> = SyncSchema;

/** A parsed `/sync` response. */
export type SyncResponse = v.InferOutput<typeof SyncSchema>;
