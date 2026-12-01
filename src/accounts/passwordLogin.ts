/**
 * Logging in with a username and password (decision 8, WFE-168): the
 * instance's app is read from the login's cache (or registered), the
 * credentials are traded for a token under the `password` grant, the token is
 * verified against `verify_credentials`, and the account is stored — which
 * makes it active. The password goes into the one token request and nowhere
 * else: nothing here stores or prints it. When the instance has the `matrix`
 * capability (decision 20) the login asks for the Matrix scopes with a fresh
 * device id, as the OAuth code flow does, and binds the account to Matrix
 * (`bindMatrix`) before storing it. Never touches `window`.
 */

import type { AccountStore, StoredAccount } from './accountStore';
import { getOrRegisterApp } from './appCache';
import { createDeviceId } from './deviceId';
import { toAdd } from './loginRecord';
import { bindMatrix } from './matrixBinding';
import type { PendingMatrix } from './pendingLogin';
import { verifyCredentials } from '../api/endpoints/accountRead';
import { type ApiError, describeApiError } from '../api/errors';
import { type Token, requestPasswordToken } from '../api/oauth';
import { scopesFor } from '../api/oauthScopes';
import { t } from '../i18n/translate';
import type { Result } from '../lib/result';
import type { Store } from '../storage/store';

/** What a password login produced for the caller to show. */
export type PasswordOutcome =
  | { readonly kind: 'ok'; readonly account: StoredAccount; readonly notice?: string }
  | { readonly kind: 'error'; readonly message: string };

/** Where to log in, as which app, and as whom. */
type PasswordParams = {
  readonly origin: string;
  readonly redirectUri: string;
  readonly appName: string;
  readonly username: string;
  readonly password: string;
  readonly now: number;
  /** The instance's `matrix` capability (decision 20): when set, the login asks for Matrix too. */
  readonly matrix?: { readonly baseUrl: string } | null;
};

/**
 * The token the instance gives {@link params}' credentials, under its cached
 * app; with {@link matrix} the app and the token ask for the Matrix scopes.
 */
async function tokenFor(
  apps: Store,
  params: PasswordParams,
  matrix: PendingMatrix | null,
): Promise<Result<Token, ApiError>> {
  const app = await getOrRegisterApp(apps, {
    ...params,
    ...(matrix === null ? {} : { deviceId: matrix.deviceId }),
  });
  if (!app.ok) {
    return app;
  }
  return requestPasswordToken(params.origin, {
    app: app.value,
    username: params.username,
    password: params.password,
    scope: scopesFor(matrix?.deviceId ?? null),
  });
}

/** The error outcome for {@link error}: a one-line message with no credentials in it. */
function failed(error: ApiError): PasswordOutcome {
  return {
    kind: 'error',
    message: t('accounts.login_failed', { reason: describeApiError(error) }),
  };
}

/**
 * Log in as {@link params}' user and say what came of it (see the module
 * comment). `now` is the clock the token's expiry is worked out from, and
 * `appName` names a first registration of the instance's app. A Matrix that
 * could not be bound never fails the login: the outcome carries one `notice`.
 */
export async function passwordLogin(
  stores: { readonly apps: Store; readonly accounts: AccountStore },
  params: PasswordParams,
): Promise<PasswordOutcome> {
  const matrix =
    params.matrix === undefined || params.matrix === null
      ? null
      : { baseUrl: params.matrix.baseUrl, deviceId: createDeviceId() };
  const token = await tokenFor(stores.apps, params, matrix);
  if (!token.ok) {
    return failed(token.error);
  }
  const verified = await verifyCredentials({
    origin: params.origin,
    token: token.value.access_token,
  });
  if (!verified.ok) {
    return failed(verified.error);
  }
  const record = toAdd(params, { account: verified.value, token: token.value }, params.now);
  const bound = await bindMatrix(matrix, record);
  const account = stores.accounts.add({ ...record, matrix: bound.matrix });
  return bound.notice === null
    ? { kind: 'ok', account }
    : { kind: 'ok', account, notice: bound.notice };
}
