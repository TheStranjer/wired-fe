/**
 * Reads the events the verification module looks at (WFE-393): the header of a
 * to-device or room event as the library hands it over (JSON text), and
 * whether it belongs to a verification. A verification event is any
 * `m.key.verification.*` event, and the `m.room.message` whose `msgtype` is
 * `m.key.verification.request`, which is how a request is sent in a room.
 */
import * as v from 'valibot';

/** The `type` prefix of the events of a verification. */
const PREFIX = 'm.key.verification.';

/** The `msgtype` of the room message that asks for a verification. */
const REQUEST_MSGTYPE = 'm.key.verification.request';

/** The parts of an event the module reads. */
const HeaderSchema = v.pipe(
  v.string(),
  v.parseJson(),
  v.object({
    type: v.string(),
    sender: v.string(),
    content: v.optional(v.record(v.string(), v.unknown()), () => ({})),
  }),
);

/** The header of an event. */
type EventHeader = v.InferOutput<typeof HeaderSchema>;

/** The header of the event {@link json}; null when it is not an event. */
export function headerOf(json: string): EventHeader | null {
  const parsed = v.safeParse(HeaderSchema, json);
  return parsed.success ? parsed.output : null;
}

/** Whether {@link header} is part of a verification. */
export function isVerificationEvent(header: EventHeader): boolean {
  return (
    header.type.startsWith(PREFIX) ||
    (header.type === 'm.room.message' && header.content['msgtype'] === REQUEST_MSGTYPE)
  );
}
