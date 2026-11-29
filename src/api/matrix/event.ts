/**
 * The Matrix event shapes every endpoint reuses (client-server API
 * `definitions/client_event.yaml`, `client_event_without_room_id.yaml` and
 * `event-schemas/.../stripped_state.yaml`), as valibot schemas (decision 7).
 * Field names stay the wire's, `content` stays an opaque record: the mapping
 * onto Wired lines lives in `src/matrix`, the one place that reads events.
 */
import * as v from 'valibot';

/** An event's `content`: any JSON object, read by whoever knows the event type. */
const ContentSchema = v.record(v.string(), v.unknown());

/** The fields every event has, with or without a room id (`ClientEventWithoutRoomID`). */
const CORE_FIELDS = {
  event_id: v.string(),
  type: v.string(),
  sender: v.string(),
  origin_server_ts: v.number(),
  content: ContentSchema,
  state_key: v.optional(v.string()),
  sticky: v.optional(v.object({ duration_ms: v.optional(v.number()) })),
} as const;

/**
 * The event that redacted another one, as `unsigned.redacted_because` carries
 * it. Its own `unsigned` is shallow: a redaction is never redacted in turn.
 */
const RedactionEventSchema = v.object({
  ...CORE_FIELDS,
  room_id: v.optional(v.string()),
  redacts: v.optional(v.string()),
  unsigned: v.optional(
    v.object({ age: v.optional(v.number()), membership: v.optional(v.string()) }),
  ),
});

/** `unsigned`: the extra information the homeserver adds to an event; every key is optional. */
export const UnsignedDataSchema = v.object({
  age: v.optional(v.number()),
  redacted_because: v.optional(RedactionEventSchema),
  transaction_id: v.optional(v.string()),
  delay_id: v.optional(v.string()),
  prev_content: v.optional(ContentSchema),
  prev_sender: v.optional(v.string()),
  replaces_state: v.optional(v.string()),
  membership: v.optional(v.string()),
  sticky_duration_remaining_ms: v.optional(v.number()),
});

/** The `unsigned` of an event. */
export type UnsignedData = v.InferOutput<typeof UnsignedDataSchema>;

/** An event as `/sync` lists it, where the room id is implied by where it sits. */
export const ClientEventWithoutRoomIdSchema = v.object({
  ...CORE_FIELDS,
  unsigned: v.optional(UnsignedDataSchema),
});

/** An event as most endpoints return it: {@link ClientEventWithoutRoomId} plus its `room_id`. */
export const ClientEventSchema = v.object({
  ...ClientEventWithoutRoomIdSchema.entries,
  room_id: v.string(),
});

/** A full client event. */
export type ClientEvent = v.InferOutput<typeof ClientEventSchema>;

/** A state event stripped to what an invited or knocking user may see. */
export const StrippedStateEventSchema = v.object({
  type: v.string(),
  state_key: v.string(),
  sender: v.string(),
  content: ContentSchema,
});

/** A stripped state event. */
export type StrippedStateEvent = v.InferOutput<typeof StrippedStateEventSchema>;
