/**
 * Response shapes several Matrix endpoints share: the empty `{}` answer of an
 * action, and the `{ event_id }` answer of one that creates an event.
 */
import * as v from 'valibot';

/** The `{}` a successful action answers with; any extra keys are dropped. */
export const AckSchema: v.GenericSchema<unknown, undefined> = v.pipe(
  v.object({}),
  v.transform(() => undefined),
);

/** The `{ event_id }` of a send, state change or redaction, mapped onto the id itself. */
export const EventIdSchema: v.GenericSchema<unknown, string> = v.pipe(
  v.object({ event_id: v.string() }),
  v.transform((body) => body.event_id),
);

/** The `{ room_id }` of a join or room creation, mapped onto the id itself. */
export const RoomIdSchema: v.GenericSchema<unknown, string> = v.pipe(
  v.object({ room_id: v.string() }),
  v.transform((body) => body.room_id),
);
