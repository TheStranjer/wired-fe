/**
 * The API leg of completing an OAuth login (decision 8): the pending origin's
 * cached app (a hit is expected; a miss registers it now), its token exchange
 * for the callback's code, and one `verify_credentials` call with the fresh
 * token. A login that asked for Matrix (decision 20) registers and exchanges
 * with the Matrix scopes of its pending device id.
 */

import { getOrRegisterApp } from './appCache';
import type { Verification } from './loginRecord';
import type { PendingLogin } from './pendingLogin';
import { verifyCredentials } from '../api/endpoints/accountRead';
import type { ApiError } from '../api/errors';
import { exchangeCode } from '../api/oauth';
import { scopesFor } from '../api/oauthScopes';
import { type Result, ok } from '../lib/result';
import type { Store } from '../storage/store';

/**
 * The cached app of {@link input.pending}'s origin, its token exchange for
 * {@link input.code}, and one `verify_credentials` call with the fresh token.
 * The first failure is returned as-is, as an `Err` of the shared {@link ApiError}.
 */
export async function exchange(input: {
  readonly apps: Store;
  readonly pending: PendingLogin;
  readonly code: string;
  readonly appName: string;
}): Promise<Result<Verification, ApiError>> {
  const { pending } = input;
  const deviceId = pending.matrix?.deviceId;
  const app = await getOrRegisterApp(input.apps, {
    origin: pending.origin,
    redirectUri: pending.redirectUri,
    appName: input.appName,
    ...(deviceId === undefined ? {} : { deviceId }),
  });
  if (!app.ok) {
    return app;
  }

  const token = await exchangeCode(pending.origin, {
    app: app.value,
    code: input.code,
    redirectUri: pending.redirectUri,
    scope: scopesFor(deviceId ?? null),
  });
  if (!token.ok) {
    return token;
  }

  const verified = await verifyCredentials({
    origin: pending.origin,
    token: token.value.access_token,
  });
  return verified.ok ? ok({ account: verified.value, token: token.value }) : verified;
}
