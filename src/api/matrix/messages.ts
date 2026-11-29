/**
 * `GET /_matrix/client/v3/rooms/{roomId}/messages` (client-server API
 * `message_pagination.yaml`): one page of a room's timeline.
 */
import * as v from 'valibot';

import { type ClientEvent, ClientEventSchema } from './event';
import { filterParam, joinPath } from './path';
import { type MatrixSession, matrixRequest } from './request';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** One page of the timeline; `end` is absent when there is nothing further in that direction. */
export type MessagesPage = {
  readonly start: string;
  readonly end: string | null;
  readonly chunk: readonly ClientEvent[];
  readonly state: readonly ClientEvent[];
};

/** The wire answer, mapped onto {@link MessagesPage}. */
const MessagesSchema: v.GenericSchema<unknown, MessagesPage> = v.pipe(
  v.object({
    start: v.string(),
    end: v.optional(v.string()),
    chunk: v.array(ClientEventSchema),
    state: v.optional(v.array(ClientEventSchema)),
  }),
  v.transform((body) => ({
    start: body.start,
    end: body.end ?? null,
    chunk: body.chunk,
    state: body.state ?? [],
  })),
);

/** What to ask {@link getRoomMessages} for. */
export type MessagesOptions = {
  readonly roomId: string;
  /** `b` walks back in time from `from`, `f` forward. */
  readonly dir: 'b' | 'f';
  /** A pagination token: a sync `prev_batch`, or the previous page's `end`. */
  readonly from?: string;
  /** The token to stop at. */
  readonly to?: string;
  /** The page size; the homeserver defaults to 10. */
  readonly limit?: number;
  /** A `RoomEventFilter`, sent as JSON. */
  readonly filter?: Readonly<Record<string, unknown>>;
};

/** Fetches one page of {@link MessagesOptions.roomId}'s timeline. */
export async function getRoomMessages(
  session: MatrixSession,
  options: MessagesOptions,
  signal?: AbortSignal,
): Promise<Result<MessagesPage, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v3', 'rooms', options.roomId, 'messages'),
    query: {
      dir: options.dir,
      from: options.from,
      to: options.to,
      limit: options.limit,
      filter: filterParam(options.filter),
    },
    schema: MessagesSchema,
    signal,
  });
}
