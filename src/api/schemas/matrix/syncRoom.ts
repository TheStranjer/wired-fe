/**
 * The per-room parts of a `/sync` response (`sync.yaml`, `rooms.join`,
 * `rooms.invite`, `rooms.leave` and `rooms.knock`) as valibot schemas
 * (decision 7). What the spec marks optional is optional here and reads as
 * empty, except what means something by being absent: `state_after`, and the
 * counts of a summary or of unread notifications, which are deltas.
 */
import * as v from 'valibot';

import {
  SyncClientEventSchema,
  SyncEventSchema,
  SyncStrippedEventSchema,
  batchOf,
  optionalBatchOf,
} from './syncEvents';

/** `RoomSummary`: who names the room and how many members it has, each part sent only when it changed. */
const SummarySchema = v.object({
  'm.heroes': v.optional(v.array(v.string()), () => []),
  'm.joined_member_count': v.optional(v.number()),
  'm.invited_member_count': v.optional(v.number()),
});

/** A highlight count and a notification count; one is left out when it did not change. */
const CountsSchema = v.object({
  highlight_count: v.optional(v.number()),
  notification_count: v.optional(v.number()),
});

/** `TimelineBatch`: the events, whether the server cut them short, and the token to page back with. */
const TimelineSchema = v.object({
  events: v.array(SyncClientEventSchema),
  limited: v.optional(v.boolean(), false),
  prev_batch: v.optional(v.string()),
});

/** The timeline of a room that has none in this response. */
const NO_TIMELINE = (): { events: never[]; limited: false } => ({ events: [], limited: false });

/** The parts of a room every kind with a history has: state, timeline and account data. */
const HISTORY = {
  state: optionalBatchOf(SyncClientEventSchema),
  /** Present only when the server uses `state_after`: then `timeline` no longer changes state. */
  state_after: v.optional(batchOf(SyncClientEventSchema)),
  timeline: v.optional(TimelineSchema, NO_TIMELINE),
  account_data: optionalBatchOf(SyncEventSchema),
} as const;

/** A room the user is in (`rooms.join`). */
export const JoinedRoomSchema = v.object({
  ...HISTORY,
  summary: v.optional(SummarySchema, () => ({ 'm.heroes': [] })),
  sticky: optionalBatchOf(SyncClientEventSchema),
  ephemeral: optionalBatchOf(SyncEventSchema),
  unread_notifications: v.optional(CountsSchema),
  unread_thread_notifications: v.optional(v.record(v.string(), CountsSchema), () => ({})),
});

/** A joined room. */
export type JoinedRoom = v.InferOutput<typeof JoinedRoomSchema>;

/** A room the user has left or was removed from (`rooms.leave`). */
export const LeftRoomSchema = v.object(HISTORY);

/** A room left. */
export type LeftRoom = v.InferOutput<typeof LeftRoomSchema>;

/** A room the user is invited to (`rooms.invite`). */
export const InvitedRoomSchema = v.object({
  invite_state: optionalBatchOf(SyncStrippedEventSchema),
});

/** A room invited to. */
export type InvitedRoom = v.InferOutput<typeof InvitedRoomSchema>;

/** A room the user knocked on (`rooms.knock`). */
export const KnockedRoomSchema = v.object({
  knock_state: optionalBatchOf(SyncStrippedEventSchema),
});

/** A room knocked on. */
export type KnockedRoom = v.InferOutput<typeof KnockedRoomSchema>;
