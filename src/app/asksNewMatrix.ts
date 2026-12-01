/**
 * Whether WiredFE's own login request asks for Matrix the signed-in account
 * lacks (WFE-407): `/matrix enable` and a `/connect` of a signed-in account
 * that now wants Matrix send the browser to `/oauth/authorize` with WiredFE's
 * own app. When this says yes the overlay approves the request itself
 * (./OwnApproval) instead of ending silently.
 */

import type { StoredAccount } from '../accounts/accountStore';
import type { PendingLogin } from '../accounts/pendingLogin';

/** A Matrix device scope in either spelling, capturing the device id. */
const DEVICE_SCOPE = /^urn:matrix:(?:org\.matrix\.msc2967\.)?client:device:(.+)$/u;

/**
 * Whether the own request asks for Matrix the {@link account} does not have:
 * the account has no Matrix identity and the pending login (or the request's
 * scopes) asks for Matrix, or the request names another Matrix device than
 * the account's.
 */
export function asksNewMatrix(
  query: Readonly<Record<string, string>>,
  account: StoredAccount,
  pending: PendingLogin | null,
): boolean {
  const scopes = (query['scope'] ?? '').split(/\s+/u);
  const identity = account.matrix ?? null;
  if (identity === null) {
    return (pending?.matrix ?? null) !== null || scopes.some((s) => s.startsWith('urn:matrix:'));
  }
  const device = scopes
    .map((scope) => DEVICE_SCOPE.exec(scope)?.[1])
    .find((id) => id !== undefined);
  return device !== undefined && device !== identity.deviceId;
}
