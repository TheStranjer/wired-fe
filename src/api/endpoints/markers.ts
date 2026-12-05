/**
 * The marker endpoints (decision 22): `GET /api/v1/markers` reads where the
 * account left off in the timelines named by the repeated `timeline[]`
 * parameter, and `POST /api/v1/markers` stores new positions from a JSON body.
 * Both answer the same `{ timeline: marker }` object. A position is the id of
 * the timeline entry: for a boost, the id of the boost (the wrapper status),
 * never of the boosted post. Mastodon answers 409 when two clients update one
 * marker at once, so a save is retried once.
 */
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import { type Markers, MarkersSchema } from '../schemas/marker';
import { type ApiSession, sessionRequestData } from '../session';

/** The one path both calls use. */
const PATH = '/api/v1/markers';

/** The newest read entry id of each timeline to save; an omitted one is left alone. */
type MarkerPositions = {
  readonly home?: string;
  readonly notifications?: string;
};

/** The markers of {@link session}'s account for {@link timelines}. */
export async function getMarkers(
  session: ApiSession,
  timelines: readonly (keyof MarkerPositions)[],
): Promise<Result<Markers, ApiError>> {
  return sessionRequestData(session, {
    path: PATH,
    query: { timeline: timelines },
    schema: MarkersSchema,
  });
}

/** The POST body: one `{ last_read_id }` object per timeline given. */
function saveBody({ home, notifications }: MarkerPositions): Record<string, unknown> {
  return {
    ...(home === undefined ? {} : { home: { last_read_id: home } }),
    ...(notifications === undefined ? {} : { notifications: { last_read_id: notifications } }),
  };
}

/**
 * Stores {@link positions} and answers the markers written. A 409 is retried
 * once; the second answer, whatever it is, is the result. `keepalive` lets the
 * request outlive a closing page.
 */
export async function saveMarkers(
  session: ApiSession,
  positions: MarkerPositions,
  keepalive = false,
): Promise<Result<Markers, ApiError>> {
  const options = {
    path: PATH,
    method: 'POST',
    json: saveBody(positions),
    keepalive,
    schema: MarkersSchema,
  } as const;
  const first = await sessionRequestData(session, options);
  const conflicted = !first.ok && first.error.kind === 'http' && first.error.status === 409;
  return conflicted ? sessionRequestData(session, options) : first;
}
