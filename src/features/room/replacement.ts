/**
 * Where an upgraded room's successor is (WFE-412): the `/join` line that
 * enters or opens it. Pure, so it is tested without a DOM.
 */

/** The server part of a Matrix user id; empty when it has none. */
function serverOf(userId: string): string {
  const colon = userId.indexOf(':');
  return colon === -1 ? '' : userId.slice(colon + 1);
}

/**
 * The line that joins {@link replacement} through the server of
 * {@link sender}, the user that sent the tombstone: the old room's members
 * are on it, so it can answer for the new room.
 */
export function joinReplacementLine(replacement: string, sender: string): string {
  const server = serverOf(sender);
  return server === '' ? `/join ${replacement}` : `/join ${replacement} via ${server}`;
}
