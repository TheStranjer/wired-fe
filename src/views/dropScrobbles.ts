/**
 * The loss of the `scrobbles` capability (decisions 5 and 23): an instance that
 * answers a listens endpoint with 404 or 501 loses the flag, cached and live.
 */
import type { ApiError } from '../api/errors';
import { withoutFeature } from '../capabilities/capabilities';
import { forgetIfUnsupported } from '../capabilities/forgetIfUnsupported';
import type { ProfileStorage } from '../capabilities/profileCache';
import type { RefreshDeps } from '../state/refreshSession';

/** Where the loss is written: the app state and the profile cache. */
type Sink = { readonly app: RefreshDeps; readonly storage: ProfileStorage };

/** Drop the flag when `error` says `origin` has no listens; answers whether it did. */
export function dropScrobblesIfUnsupported(sink: Sink, origin: string, error: ApiError): boolean {
  if (!forgetIfUnsupported(sink.storage, origin, error)) {
    return false;
  }
  const profile = sink.app.getState().profiles.get(origin);
  if (profile !== undefined) {
    const capabilities = withoutFeature(profile.capabilities, 'scrobbles');
    sink.app.dispatch({ type: 'profile', profile: { ...profile, capabilities } });
  }
  return true;
}
