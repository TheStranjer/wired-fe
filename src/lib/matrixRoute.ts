/**
 * The Matrix hash routes (decision 4, WFE-375), in the shape matrix.to links
 * use: `#/#alias:server` (a room by alias), `#/!room:server` or `#/!room` (a
 * room by id; room version 12 ids have no server), `#/!room:server/$event` (a
 * room at one event) and `#/@user:server` (a Matrix user). The server is part
 * of the identifier, so there is no `<host>` segment. The sigil stays literal
 * and everything after it is percent-encoded except `:`, so an id that holds a
 * `/`, a space or any other awkward character round-trips. A user id has a
 * `:` and no second `@`, which is how it is told from the fedi `#/@user@host`.
 * Pure: ./route calls these with the decoded segments of the hash.
 */

/** One Matrix place the address bar can point at; `value` is the decoded identifier, sigil included. */
export type MatrixRoute =
  | { readonly kind: 'matrixAlias'; readonly value: string }
  | { readonly kind: 'matrixRoom'; readonly value: string; readonly event?: string }
  | { readonly kind: 'matrixUser'; readonly value: string };

/** A room id: `!`, an opaque part and, before room version 12, `:server`. */
const ROOM_ID = /^![^:]+(?::.+)?$/u;

/** A room alias: `#`, a name, `:server`. */
const ALIAS = /^#[^:]+:.+$/u;

/** A user id: `@`, a local part, `:server`, and no further `@`. */
const USER_ID = /^@[^:@]+:[^@]+$/u;

/** An event id: `$` and an opaque part. */
const EVENT_ID = /^\$.+$/u;

/** The room route for {@link room}, at {@link event} when there is one. */
function roomRoute(room: string, event: string | undefined): MatrixRoute {
  return event === undefined
    ? { kind: 'matrixRoom', value: room }
    : { kind: 'matrixRoom', value: room, event };
}

/**
 * The Matrix route whose decoded first segment is {@link first} and whose
 * decoded second segment, when the hash has one, is {@link event}; null when
 * they spell no Matrix identifier (a fedi route, junk, or an event on anything
 * but a room).
 */
export function parseMatrixSegments(first: string, event: string | undefined): MatrixRoute | null {
  if (ROOM_ID.test(first)) {
    return event === undefined || EVENT_ID.test(event) ? roomRoute(first, event) : null;
  }
  if (event !== undefined) {
    return null;
  }
  if (ALIAS.test(first)) {
    return { kind: 'matrixAlias', value: first };
  }
  return USER_ID.test(first) ? { kind: 'matrixUser', value: first } : null;
}

/** {@link id} without its sigil, percent-encoded, the `:` of its server left readable. */
function encodeRest(id: string): string {
  return encodeURIComponent(id.slice(1)).replaceAll('%3A', ':');
}

/** The hash (leading `#` included) that {@link route} is spelled as. */
export function formatMatrixRoute(route: MatrixRoute): string {
  const head = `#/${route.value.charAt(0)}${encodeRest(route.value)}`;
  return route.kind === 'matrixRoom' && route.event !== undefined
    ? `${head}/$${encodeRest(route.event)}`
    : head;
}
