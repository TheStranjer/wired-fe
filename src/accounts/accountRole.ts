/**
 * What an account may do (decision 8): the scopes its token was granted and
 * the role the server gave its user. Pure.
 */

import type { StoredAccount } from './accountStore';
import { ADMIN_SCOPES, OAUTH_SCOPES } from '../api/oauth';

/** The scopes an authorization request signs in again with when the account's fall short (WFE-518). */
export const WIDER_LOGIN_SCOPES = ADMIN_SCOPES;

/** The scopes {@link account}'s token holds; the usual ones for an account stored before they were kept. */
export function heldScopes(account: StoredAccount): readonly string[] {
  return account.scopes ?? OAUTH_SCOPES.split(' ');
}

/** The space-separated words of {@link text}. */
function words(text: string): readonly string[] {
  return text.split(/\s+/u).filter((word) => word !== '');
}

/** The scopes in a token answer's space-separated {@link scope}, falling back to {@link requested} when the server named none. */
export function grantedScopes(scope: string, requested: string): readonly string[] {
  const granted = words(scope);
  return granted.length > 0 ? granted : words(requested);
}

/** Whether {@link account} is known to be an admin. */
export function isAdmin(account: StoredAccount): boolean {
  return account.isAdmin === true;
}

/** Whether {@link account}'s token may read and write admin endpoints: `admin`, or both `admin:read` and `admin:write`. */
export function hasAdminScopes(account: StoredAccount): boolean {
  const scopes = new Set(account.scopes);
  return scopes.has('admin') || (scopes.has('admin:read') && scopes.has('admin:write'));
}

/** The scopes of the OAuth app that issued {@link account}'s token, the only one that can refresh or revoke it; undefined for the usual app. */
export function appScopes(account: StoredAccount): string | undefined {
  return hasAdminScopes(account) ? ADMIN_SCOPES : undefined;
}
