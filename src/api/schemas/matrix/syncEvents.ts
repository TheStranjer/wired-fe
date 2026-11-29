/**
 * The event shapes `GET /v3/sync` carries (client-server API `sync.yaml`,
 * `definitions/event_batch.yaml`, `timeline_batch.yaml`), as valibot schemas
 * (decision 7). Every parsed event keeps the object it was parsed from as
 * `raw`: the crypto library wants the original JSON of to-device and encrypted
 * events, and a schema strips what it does not know.
 */
import * as v from 'valibot';

import { ClientEventWithoutRoomIdSchema, StrippedStateEventSchema } from '../../matrix/event';

/** The original JSON object of an event, exactly as the homeserver sent it. */
export type RawEvent = Readonly<Record<string, unknown>>;

/** One issue as a line: where it is, then what is wrong. */
export function describeIssue(issue: v.BaseIssue<unknown>): string {
  const path = v.getDotPath(issue);
  return path === null ? issue.message : `${path}: ${issue.message}`;
}

/** A schema for an event object that outputs what {@link schema} parses and the input object as `raw`. */
function withRaw<TOutput extends object>(
  schema: v.GenericSchema<unknown, TOutput>,
): v.GenericSchema<unknown, TOutput & { readonly raw: RawEvent }> {
  return v.pipe(
    v.record(v.string(), v.unknown()),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      const parsed = v.safeParse(schema, dataset.value);
      if (!parsed.success) {
        addIssue({ message: describeIssue(parsed.issues[0]) });
        return NEVER;
      }
      return { ...parsed.output, raw: dataset.value };
    }),
  );
}

/** An event that has no room id or event id: `type` and `content`, and the sender when the server says (presence, to-device). */
const BasicEventSchema = v.object({
  type: v.string(),
  content: v.record(v.string(), v.unknown()),
  sender: v.optional(v.string()),
});

/** A basic event (account data, ephemeral, presence, to-device) with its raw object. */
export const SyncEventSchema = withRaw(BasicEventSchema);

/** A basic event with its raw object. */
export type SyncEvent = v.InferOutput<typeof SyncEventSchema>;

/** A room event as `/sync` lists it (timeline, state, sticky), with its raw object. */
export const SyncClientEventSchema = withRaw(ClientEventWithoutRoomIdSchema);

/** A room event with its raw object. */
export type SyncClientEvent = v.InferOutput<typeof SyncClientEventSchema>;

/** A stripped state event of an invite or a knock, with its raw object. */
export const SyncStrippedEventSchema = withRaw(StrippedStateEventSchema);

/** A stripped state event with its raw object. */
export type SyncStrippedEvent = v.InferOutput<typeof SyncStrippedEventSchema>;

/** A batch of events: `{ events }`. */
type EventBatch<TEvent> = { readonly events: readonly TEvent[] };

/** A batch whose `events` may be left out, which then reads as none. */
export function batchOf<TEvent>(
  event: v.GenericSchema<unknown, TEvent>,
): v.GenericSchema<unknown, EventBatch<TEvent>> {
  return v.object({ events: v.optional(v.array(event), () => []) });
}

/** A batch the server may leave out altogether, which then reads as an empty one. */
export function optionalBatchOf<TEvent>(
  event: v.GenericSchema<unknown, TEvent>,
): v.GenericSchema<unknown, EventBatch<TEvent>> {
  return v.optional(batchOf(event), () => ({ events: [] }));
}
