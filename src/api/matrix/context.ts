/**
 * `GET /_matrix/client/v3/rooms/{roomId}/context/{eventId}` (client-server API
 * `event_context.yaml`): the events around one event.
 */
import * as v from 'valibot';

import { type ClientEvent, ClientEventSchema } from './event';
import { filterParam, joinPath } from './path';
import { type MatrixSession, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** The events around one event; `start` and `end` are tokens for `/messages`. */
export type EventContext = {
  readonly start: string | null;
  readonly end: string | null;
  readonly eventsBefore: readonly ClientEvent[];
  readonly event: ClientEvent | null;
  readonly eventsAfter: readonly ClientEvent[];
  readonly state: readonly ClientEvent[];
};

/** The wire answer, mapped onto {@link EventContext}. */
const ContextSchema: v.GenericSchema<unknown, EventContext> = v.pipe(
  v.object({
    start: v.optional(v.string()),
    end: v.optional(v.string()),
    events_before: v.optional(v.array(ClientEventSchema)),
    event: v.optional(ClientEventSchema),
    events_after: v.optional(v.array(ClientEventSchema)),
    state: v.optional(v.array(ClientEventSchema)),
  }),
  v.transform((body) => ({
    start: body.start ?? null,
    end: body.end ?? null,
    eventsBefore: body.events_before ?? [],
    event: body.event ?? null,
    eventsAfter: body.events_after ?? [],
    state: body.state ?? [],
  })),
);

/** What to ask {@link getEventContext} for. */
export type ContextOptions = {
  readonly roomId: string;
  readonly eventId: string;
  /** How many events around it, before and after together; the homeserver defaults to 10. */
  readonly limit?: number;
  /** A `RoomEventFilter`, sent as JSON. */
  readonly filter?: Readonly<Record<string, unknown>>;
};

/** Fetches the events around {@link ContextOptions.eventId}. */
export async function getEventContext(
  session: MatrixSession,
  options: ContextOptions,
  signal?: AbortSignal,
): Promise<Result<EventContext, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v3', 'rooms', options.roomId, 'context', options.eventId),
    query: {
      limit: options.limit,
      filter: filterParam(options.filter),
    },
    schema: ContextSchema,
    signal,
  });
}
