/**
 * The 404/501 rule of decision 5: an instance that carried a capability but
 * answers its endpoint with "no such thing" has the capability wrong, so its
 * cached profile is dropped and the next load detects it afresh. It serves the
 * settings store (`settingsStore`, whose errors are already classified) and the
 * scrobble endpoints (`scrobbles`, decision 23), which answer a plain
 * {@link ApiError}. The caller drops the live flag.
 */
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
