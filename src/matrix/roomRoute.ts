/**
 * The hash route of a Matrix event (WFE-381, decision 4): `#/!room:server/$event`,
 * what a notification's click sends the address bar to so the room opens at that
 * event. Ids keep their `!`, `$` and `:`; anything else that is not safe in a
 * path segment is percent-encoded. Pure: nothing here touches the address bar.
 */

/** One id as a path segment, with the characters every Matrix id carries left readable. */
function segment(id: string): string {
  return encodeURIComponent(id).replaceAll('%24', '$').replaceAll('%3A', ':');
}

/** The hash that opens the room {@link roomId} at the event {@link eventId}. */
export function roomRoute(roomId: string, eventId: string): string {
  return `#/${segment(roomId)}/${segment(eventId)}`;
}
