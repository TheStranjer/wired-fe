/**
 * What the scrobble form and `/scrobble <text>` share around a post (decision
 * 23): the call that sends it, the line a success prints and what a refusal
 * says, including dropping the capability of an instance that answers 404 or
 * 501 (decision 5).
 */

import type { AppState } from './appState';
import type { AppAction } from './reducer';
import type { SessionCall } from './refreshSession';
import { type ScrobbleDraft, postScrobble } from '../api/endpoints/scrobbles';
import { type ApiError, describeApiError } from '../api/errors';
import type { Scrobble } from '../api/schemas/scrobble';
import { withoutFeature } from '../capabilities/capabilities';
import { forgetIfUnsupported } from '../capabilities/forgetIfUnsupported';
import type { ProfileStorage } from '../capabilities/profileCache';
import { t } from '../i18n/translate';
import { err } from '../lib/result';

/** What a refusal needs: the state, a way to change it and the cached profiles. */
type RefusalDeps = {
  readonly state: AppState;
  readonly dispatch: (action: AppAction) => void;
  readonly profiles: ProfileStorage;
};

/** The post of {@link draft} as a call made with a session. */
export function listenCall(draft: ScrobbleDraft): SessionCall<Scrobble> {
  return async (session) => {
    const posted = await postScrobble(session, draft);
    if (posted.ok) {
      return posted;
    }
    const { error } = posted;
    return err(
      error.kind === 'localOnly'
        ? { kind: 'http', status: 422, message: t('state.scrobble_local') }
        : error,
    );
  };
}

/** The line a posted {@link draft} prints. */
export function nowPlaying(draft: ScrobbleDraft): string {
  const artist = draft.artist ?? '';
  const kind = artist === '' ? 'title_only' : 'artist';
  return t('state.now_playing', { kind, artist, title: draft.title });
}

/** Takes the `scrobbles` flag off {@link origin} when {@link error} says it has no such endpoint. */
function dropIfUnsupported(deps: RefusalDeps, origin: string, error: ApiError): void {
  const profile = deps.state.profiles.get(origin);
  if (forgetIfUnsupported(deps.profiles, origin, error) && profile !== undefined) {
    const capabilities = withoutFeature(profile.capabilities, 'scrobbles');
    deps.dispatch({ type: 'profile', profile: { ...profile, capabilities } });
  }
}

/** What to show for a post {@link origin} refused: the server's own words for a 422. */
export function listenRefused(deps: RefusalDeps, origin: string, error: ApiError): string {
  dropIfUnsupported(deps, origin, error);
  return error.kind === 'http' && error.status === 422 ? error.message : describeApiError(error);
}
