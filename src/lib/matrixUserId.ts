/**
 * Matrix user ids: `@localpart:server`. {@link parseMatrixUserId} tells one
 * from a fediverse handle (`@user@host`, a second `@` and no colon) so a
 * command or route can send each word to the right place. The server name is
 * a DNS name or an IPv6 literal with an optional port. Pure.
 */

/** A parsed Matrix user id. */
export type MatrixUserId = {
  /** The whole id, as written. */
  readonly id: string;
  readonly localpart: string;
  /** The server name, port included. */
  readonly server: string;
};

/** The whole id: `@`, a localpart without `:`, `@` or space, `:`, then a server name. */
const USER_ID =
  /^@(?<localpart>[^\s:@]+):(?<server>(?:[A-Za-z0-9.-]{1,255}|\[[0-9A-Fa-f:.]{2,45}\])(?::\d{1,5})?)$/u;

/** The parts of {@link word}, or null when it is not a Matrix user id (a fediverse handle is not one). */
export function parseMatrixUserId(word: string): MatrixUserId | null {
  const found = USER_ID.exec(word);
  const { localpart, server } = found?.groups ?? {};
  return localpart === undefined || server === undefined ? null : { id: word, localpart, server };
}
