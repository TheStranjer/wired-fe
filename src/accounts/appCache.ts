/**
 * The per-instance OAuth app cache (decision 8): the first login to an
 * instance registers WiredFE with `POST /api/v1/apps`, and the returned client
 * credentials are stored under `"<origin> <redirectUri>"` in the given
 * {@link Store}. Every later login with the same origin and redirect URI reads
 * them back without a request; {@link forgetApp} drops an entry when the
 * instance rejects the stored client. Reads are validated, so a corrupt value
 * causes a fresh registration instead of reaching the login flow.
 */

import * as v from 'valibot';

import type { ApiError } from '../api/errors';
import { type AppCredentials, AppCredentialsSchema, registerApp } from '../api/oauth';
import { scopesFor } from '../api/oauthScopes';
import { type Result, ok } from '../lib/result';
import type { Store } from '../storage/store';

/** The cache key for one instance and redirect URI: the two joined by a space. */
function cacheKey(origin: string, redirectUri: string): string {
  return `${origin} ${redirectUri}`;
}

/**
 * The cached registration for one instance and redirect URI, or undefined
 * when none is stored (or the stored value is corrupt). Never registers.
 */
export function cachedApp(
  store: Store,
  params: { readonly origin: string; readonly redirectUri: string },
): AppCredentials | undefined {
  return store.get(cacheKey(params.origin, params.redirectUri), AppCredentialsSchema);
}

/** A stored registration: the credentials, and whether it was registered with the Matrix scopes. */
const StoredAppSchema: v.GenericSchema<
  unknown,
  { readonly app: AppCredentials; readonly matrix: boolean }
> = v.pipe(
  v.object({
    client_id: v.string(),
    client_secret: v.string(),
    matrix: v.optional(v.boolean(), false),
  }),
  v.transform((stored) => ({
    app: { client_id: stored.client_id, client_secret: stored.client_secret },
    matrix: stored.matrix,
  })),
);

/**
 * The app credentials to log in with: the cached registration for this origin
 * and redirect URI when one is stored and valid (no request at all), else a
 * fresh {@link registerApp}. A successful registration is stored; a failed one
 * leaves the cache untouched. With a {@link params.deviceId} (a login that
 * asks for Matrix, decision 20) a cached registration must also have been made
 * with the Matrix scopes; one made without them is replaced by a registration
 * that asks for the Matrix API scope and that device's scope, and is marked.
 */
export async function getOrRegisterApp(
  store: Store,
  params: {
    readonly origin: string;
    readonly redirectUri: string;
    readonly appName: string;
    readonly deviceId?: string;
  },
): Promise<Result<AppCredentials, ApiError>> {
  const key = cacheKey(params.origin, params.redirectUri);
  const cached = store.get(key, StoredAppSchema);
  if (cached !== undefined && (cached.matrix || params.deviceId === undefined)) {
    return ok(cached.app);
  }

  const { deviceId } = params;
  const registered = await registerApp(params.origin, {
    appName: params.appName,
    redirectUri: params.redirectUri,
    ...(deviceId === undefined ? {} : { scopes: scopesFor(deviceId) }),
  });
  if (registered.ok) {
    store.set(
      key,
      deviceId === undefined ? registered.value : { ...registered.value, matrix: true },
    );
  }
  return registered;
}

/**
 * Drops the cached registration for one instance and redirect URI, so the
 * next {@link getOrRegisterApp} registers again. Used when an instance rejects
 * the stored client; removing an absent entry is a no-op.
 */
export function forgetApp(
  store: Store,
  params: { readonly origin: string; readonly redirectUri: string },
): void {
  store.remove(cacheKey(params.origin, params.redirectUri));
}
