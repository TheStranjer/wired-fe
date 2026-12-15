/**
 * The other grants of an instance's OAuth endpoints (decision 8), beside the
 * redirect login's (./oauth): a username and password (WFE-168) or the app
 * itself trades for an access token, and a token is revoked again. Anonymous
 * calls like the rest: the app credentials travel in the JSON body.
 */
import type { ApiError } from './errors';
import { requestData } from './http';
import { type AppCredentials, OAUTH_SCOPES, type Token, TokenSchema } from './oauth';
import { NothingSchema } from './response';
import type { Result } from '../lib/result';

/**
 * Asks for an app token (the `client_credentials` grant) on behalf of the
 * registered {@link params.app}: a token for the app itself, with no user
 * behind it, which is what creating an account is authorised with.
 */
export async function requestAppToken(
  origin: string,
  params: { readonly app: AppCredentials },
): Promise<Result<Token, ApiError>> {
  return requestData({
    origin,
    path: '/oauth/token',
    method: 'POST',
    json: {
      grant_type: 'client_credentials',
      client_id: params.app.client_id,
      client_secret: params.app.client_secret,
      scope: OAUTH_SCOPES,
    },
    schema: TokenSchema,
  });
}

/** Revokes {@link params.token} on the instance at {@link origin}, logging the account out. */
export async function revokeToken(
  origin: string,
  params: { readonly app: AppCredentials; readonly token: string },
): Promise<Result<null, ApiError>> {
  return requestData({
    origin,
    path: '/oauth/revoke',
    method: 'POST',
    json: {
      client_id: params.app.client_id,
      client_secret: params.app.client_secret,
      token: params.token,
    },
    schema: NothingSchema,
  });
}

/**
 * Trades a username and password for an access token (the `password` grant)
 * on behalf of the registered {@link params.app}. The password goes into this
 * one request body and nowhere else.
 */
export async function requestPasswordToken(
  origin: string,
  params: {
    readonly app: AppCredentials;
    readonly username: string;
    readonly password: string;
    /** The scopes to ask for; the usual {@link OAUTH_SCOPES} when absent. */
    readonly scope?: string;
  },
): Promise<Result<Token, ApiError>> {
  return requestData({
    origin,
    path: '/oauth/token',
    method: 'POST',
    json: {
      grant_type: 'password',
      username: params.username,
      password: params.password,
      client_id: params.app.client_id,
      client_secret: params.app.client_secret,
      scope: params.scope ?? OAUTH_SCOPES,
    },
    schema: TokenSchema,
  });
}
