/**
 * The per-instance OAuth app cache (decision 8): the first login to an
 * instance registers WiredFE with `POST /api/v1/apps`, and the returned client
 * credentials are stored under `"<origin> <redirectUri>"` in the given
 * {@link Store}. An app registered with other scopes than
 * {@link OAUTH_SCOPES} is a separate entry, `"<origin> <redirectUri> <scopes>"`.
 * Every later login with the same origin, redirect URI and scopes reads
 * them back without a request; {@link forgetApp} drops an entry when the
 * instance rejects the stored client. Reads are validated, so a corrupt value
 * causes a fresh registration instead of reaching the login flow.
 */

import type { ApiError } from '../api/errors';
import { type AppCredentials, AppCredentialsSchema, OAUTH_SCOPES, registerApp } from '../api/oauth';
import { type Result, ok } from '../lib/result';
import type { Store } from '../storage/store';

/** What names one cached registration; absent {@link scopes} are the usual ones. */
type AppKey = {
  readonly origin: string;
  readonly redirectUri: string;
  readonly scopes?: string;
};

/**
 * The cache key for one registration: instance and redirect URI joined by a
 * space, followed by the scopes only when they are not {@link OAUTH_SCOPES},
 * so apps cached before scopes could vary stay valid.
 */
function cacheKey(origin: string, redirectUri: string, scopes?: string): string {
  const key = `${origin} ${redirectUri}`;
  return scopes === undefined || scopes === OAUTH_SCOPES ? key : `${key} ${scopes}`;
}

/**
 * The cached registration for one instance, redirect URI and scopes, or
 * undefined when none is stored (or the stored value is corrupt). Never
 * registers.
 */
export function cachedApp(store: Store, params: AppKey): AppCredentials | undefined {
  return store.get(
    cacheKey(params.origin, params.redirectUri, params.scopes),
    AppCredentialsSchema,
  );
}

/**
 * The app credentials to log in with: the cached registration for this origin,
 * redirect URI and scopes when one is stored and valid (no request at all), else a
 * fresh {@link registerApp}. A successful registration is stored; a failed one
 * leaves the cache untouched.
 */
export async function getOrRegisterApp(
  store: Store,
  params: AppKey & { readonly appName: string },
): Promise<Result<AppCredentials, ApiError>> {
  const key = cacheKey(params.origin, params.redirectUri, params.scopes);
  const cached = store.get(key, AppCredentialsSchema);
  if (cached !== undefined) {
    return ok(cached);
  }

  const registered = await registerApp(params.origin, {
    appName: params.appName,
    redirectUri: params.redirectUri,
    ...(params.scopes === undefined ? {} : { scopes: params.scopes }),
  });
  if (registered.ok) {
    store.set(key, registered.value);
  }
  return registered;
}

/**
 * Drops the cached registration for one instance, redirect URI and scopes, so
 * the next {@link getOrRegisterApp} registers again. Used when an instance rejects
 * the stored client; removing an absent entry is a no-op.
 */
export function forgetApp(store: Store, params: AppKey): void {
  store.remove(cacheKey(params.origin, params.redirectUri, params.scopes));
}
