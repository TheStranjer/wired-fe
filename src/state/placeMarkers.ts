/**
 * The server half of the reading place (decision 22): the account's markers
 * read and written with its own token. Failures are silent; a 404 or 501 takes
 * the marker flags off the instance (decision 5).
 */
import { type RefreshDeps, withFreshToken } from './refreshSession';
import { accountByKey } from './selectors';
import { getMarkers, saveMarkers } from '../api/endpoints/markers';
import type { ApiError } from '../api/errors';
import type { Markers } from '../api/schemas/marker';
import { forgetMarkersIfUnsupported } from '../capabilities/forgetIfUnsupported';
import type { ProfileStorage } from '../capabilities/profileCache';
import type { PlaceTimeline } from '../lib/placeTimeline';

/** What reaching the markers needs: the token seam and the cached profiles. */
export type MarkerDeps = {
  readonly refresh: RefreshDeps;
  readonly profiles: ProfileStorage;
};

/** Places by timeline; an absent key means none. */
export type Places = Partial<Record<PlaceTimeline, string>>;

/** Drop the marker flags of the account's instance when it turns out not to serve markers. */
function refused({ refresh, profiles }: MarkerDeps, accountKey: string, error: ApiError): void {
  const state = refresh.getState();
  const profile = state.profiles.get(accountByKey(state, accountKey)?.origin ?? '');
  if (profile === undefined) {
    return;
  }
  const capabilities = forgetMarkersIfUnsupported(profiles, profile, error);
  if (capabilities !== profile.capabilities) {
    refresh.dispatch({ type: 'profile', profile: { ...profile, capabilities } });
  }
}

/** The place of each marker answered. */
export function placesOf({ home, notifications }: Markers): Places {
  return {
    ...(home === undefined ? {} : { home: home.last_read_id }),
    ...(notifications === undefined ? {} : { notifications: notifications.last_read_id }),
  };
}

/** The server's markers for `timelines`; null when they could not be read. */
export async function readMarkers(
  deps: MarkerDeps,
  accountKey: string,
  timelines: readonly PlaceTimeline[],
): Promise<Markers | null> {
  const answer = await withFreshToken(
    deps.refresh,
    accountKey,
    async (session) => await getMarkers(session, timelines),
  );
  if (!answer.ok) {
    refused(deps, accountKey, answer.error);
    return null;
  }
  return answer.value;
}

/** One write: the places, and whether it must survive the page closing. */
type Write = { readonly places: Places; readonly keepalive: boolean };

/** Write the places to the server; the markers it answers, or null when it did not take them. */
export async function writeMarkers(
  deps: MarkerDeps,
  accountKey: string,
  { places, keepalive }: Write,
): Promise<Markers | null> {
  const answer = await withFreshToken(
    deps.refresh,
    accountKey,
    async (session) => await saveMarkers(session, places, keepalive),
  );
  if (!answer.ok) {
    refused(deps, accountKey, answer.error);
    return null;
  }
  return answer.value;
}
