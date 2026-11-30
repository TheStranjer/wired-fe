/**
 * Where an instance lets its users manage their account: approve a reset of
 * their cross-signing keys (WFE-384) or sign a session out that the homeserver
 * will not delete for a client (WFE-402).
 */

/** The account-management page of the instance at {@link origin}. */
export function accountPageUrl(origin: string): string {
  return `${origin}/account`;
}
