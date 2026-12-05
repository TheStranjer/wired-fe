/**
 * The 404/501 rule of decision 5: an instance that carried a capability but
 * answers its endpoint with "no such thing" has the capability wrong, so its
 * cached profile is dropped and the next load detects it afresh. It serves the
 * settings store (`settingsStore`, whose errors are already classified), and the
 * scrobble (`scrobbles`, decision 23) and marker (`homeMarker`,
 * `notificationsMarker`, decision 22) endpoints, and the v1 filter list
 * (`filtersV1`, decision 15) and the unread notification count (`unreadCount`,
 * decision 22), which answer a plain {@link ApiError}. The caller drops the live flag.
 */
import { type Capabilities, withoutFeature } from './capabilities';
import type { InstanceProfile } from './detect';
import { type ProfileStorage, forgetProfile } from './profileCache';
import type { SettingsStoreError } from '../api/endpoints/settingsStore';
import type { ApiError } from '../api/errors';

/** Whether {@link error} says the instance does not serve the endpoint at all. */
function isUnsupported(error: SettingsStoreError | ApiError): boolean {
  if (error.kind === 'http') {
    return error.status === 404 || error.status === 501;
  }
  return error.kind === 'unsupported';
}

/**
 * Drops {@link origin}'s cached profile when {@link error} is `unsupported`, a
 * 404 or a 501; answers whether it did. Any other error leaves the profile
 * alone.
 */
export function forgetIfUnsupported(
  storage: ProfileStorage,
  origin: string,
  error: SettingsStoreError | ApiError,
): boolean {
  if (!isUnsupported(error)) {
    return false;
  }
  forgetProfile(storage, origin);
  return true;
}

/**
 * What {@link profile}'s instance can do after its markers endpoint failed with
 * {@link error}: on 404 or 501 neither marker flag, and the cached profile is
 * dropped; on any other error the same capabilities, untouched.
 */
export function forgetMarkersIfUnsupported(
  storage: ProfileStorage,
  profile: InstanceProfile,
  error: ApiError,
): Capabilities {
  if (!forgetIfUnsupported(storage, profile.origin, error)) {
    return profile.capabilities;
  }
  return withoutFeature(withoutFeature(profile.capabilities, 'homeMarker'), 'notificationsMarker');
}
