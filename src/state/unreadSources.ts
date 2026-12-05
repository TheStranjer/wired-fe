/**
 * Where an account's unread notification count comes from (decision 22), tried
 * in order: the server's own count, Pleroma's marker count, and a count of the
 * first page past the notifications place. A 404 or 501 drops the flag behind
 * a source (decision 5); any other failure answers null, to keep the old count.
 */
import { newerPlace } from './readingPlace';
import { type RefreshDeps, type SessionCall, withFreshToken } from './refreshSession';
import { accountByKey, sessionHasFeature } from './selectors';
import { pageCounted, serverCounted, UNREAD_PAGE_LIMIT, type UnreadCount } from './unreadCounts';
import { getMarkers } from '../api/endpoints/markers';
import { listNotifications, unreadCount } from '../api/endpoints/notifications';
import type { ApiError } from '../api/errors';
import { withoutFeature } from '../capabilities/capabilities';
import type { InstanceProfile } from '../capabilities/detect';
import {
  forgetIfUnsupported,
  forgetMarkersIfUnsupported,
} from '../capabilities/forgetIfUnsupported';
import type { ProfileStorage } from '../capabilities/profileCache';
import type { PlaceStore } from '../lib/placeTimeline';
import type { Result } from '../lib/result';

/** What counting needs: the token seam, the cached profiles and the local places. */
export type SourceDeps = {
  readonly refresh: RefreshDeps;
  readonly profiles: ProfileStorage;
  readonly places: PlaceStore;
};

/** Whose count, with what. */
type Job = { readonly deps: SourceDeps; readonly accountKey: string };

/** One API call as the job's account. */
async function ask<T>(job: Job, call: SessionCall<T>): Promise<Result<T, ApiError>> {
  return await withFreshToken(job.deps.refresh, job.accountKey, call);
}

/** The profile of the job's instance, while it is known. */
function profileOf({ deps, accountKey }: Job): InstanceProfile | undefined {
  const state = deps.refresh.getState();
  return state.profiles.get(accountByKey(state, accountKey)?.origin ?? '');
}

/** Count the first page past the newer of the server's `marker` and the local place. */
async function fromPage(job: Job, marker: string | undefined): Promise<UnreadCount | null> {
  const answer = await ask(
    job,
    async (session) => await listNotifications(session, { page: { limit: UNREAD_PAGE_LIMIT } }),
  );
  if (!answer.ok) {
    return null;
  }
  const local = job.deps.places.get(job.accountKey, 'notifications');
  const ids = answer.value.items.map((notification) => notification.id);
  return pageCounted(ids, newerPlace(marker, local));
}

/** After a failed marker read: drop the marker flags and count the page, when unserved. */
async function withoutMarkers(job: Job, error: ApiError): Promise<UnreadCount | null> {
  const profile = profileOf(job);
  if (profile === undefined) {
    return null;
  }
  const { refresh, profiles } = job.deps;
  const capabilities = forgetMarkersIfUnsupported(profiles, profile, error);
  if (capabilities === profile.capabilities) {
    return null;
  }
  refresh.dispatch({ type: 'profile', profile: { ...profile, capabilities } });
  return await fromPage(job, undefined);
}

/** Pleroma's marker count, else the page counted past the marker. */
async function fromMarker(job: Job): Promise<UnreadCount | null> {
  const state = job.deps.refresh.getState();
  if (!sessionHasFeature(state, job.accountKey, 'notificationsMarker')) {
    return await fromPage(job, undefined);
  }
  const answer = await ask(job, async (session) => await getMarkers(session, ['notifications']));
  if (!answer.ok) {
    return await withoutMarkers(job, answer.error);
  }
  const marker = answer.value.notifications;
  const counted = marker?.pleroma?.unread_count;
  return counted === undefined
    ? await fromPage(job, marker?.last_read_id)
    : serverCounted('marker', counted);
}

/** After a failed server count: drop the flag and try the next source, when unserved. */
async function withoutServerCount(job: Job, error: ApiError): Promise<UnreadCount | null> {
  const profile = profileOf(job);
  const { refresh, profiles } = job.deps;
  if (profile === undefined || !forgetIfUnsupported(profiles, profile.origin, error)) {
    return null;
  }
  const capabilities = withoutFeature(profile.capabilities, 'unreadCount');
  refresh.dispatch({ type: 'profile', profile: { ...profile, capabilities } });
  return await fromMarker(job);
}

/** The account's unread notifications now; null when they could not be counted. */
export async function countUnread(
  deps: SourceDeps,
  accountKey: string,
): Promise<UnreadCount | null> {
  const job: Job = { deps, accountKey };
  if (!sessionHasFeature(deps.refresh.getState(), accountKey, 'unreadCount')) {
    return await fromMarker(job);
  }
  const answer = await ask(job, async (session) => await unreadCount(session));
  return answer.ok
    ? serverCounted('server', answer.value)
    : await withoutServerCount(job, answer.error);
}
