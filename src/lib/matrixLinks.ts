/**
 * Matrix links (WFE-387): the two forms a link to a room, an event or a user
 * is written as, read into one shape, and the `matrix.to` permalink written
 * back. `https://matrix.to/#/<id>[/<event>][?via=<server>…]` has the very
 * shape of WiredFE's own Matrix hash routes (./matrixRoute); the `matrix:` URI
 * (`matrix:r/alias:server`, `matrix:roomid/room:server/e/event`,
 * `matrix:u/user:server`) names the same things by a type word and leaves out
 * the sigil. Percent-escapes are decoded. Anything else, a malformed escape, a
 * `http:` matrix.to and a `matrix:` URI with an unknown type included, is not
 * a link. Pure: nothing here opens anything.
 */

import { type MatrixRoute, formatMatrixRoute, parseMatrixSegments } from './matrixRoute';

/**
 * What a Matrix link points at. `id` is the identifier with its sigil; an
 * `event` link carries the `$event` id in `eventId` and the room (or alias) it
 * is in as `id`. `via` lists the servers to reach the room through.
 */
export type MatrixLink = {
  readonly kind: 'room' | 'alias' | 'event' | 'user';
  readonly id: string;
  readonly eventId?: string;
  readonly via: readonly string[];
};

/** The decoded path of a link: one identifier, and the event after it when there is one. */
type Parts = { readonly first: string; readonly event: string | undefined; readonly query: string };

/** A matrix.to link: its fragment path, and the query after a `?`. */
const MATRIX_TO = /^https:\/\/matrix\.to\/#\/([^?]*)(?:\?(.*))?$/iu;

/** A `matrix:` URI: an optional `//authority/`, the path, the query, and a fragment that is ignored. */
const MATRIX_URI = /^matrix:(?:\/\/[^/?#]*\/)?([^?#]*)(?:\?([^#]*))?(?:#.*)?$/iu;

/** The sigil of the identifier each `matrix:` type word names. */
const URI_SIGILS: ReadonlyMap<string, string> = new Map([
  ['r', '#'],
  ['roomid', '!'],
  ['u', '@'],
]);

/** An event id: `$` and an opaque part. */
const EVENT_ID = /^\$.+$/u;

/** The kind each identifier a route names stands for. */
const KINDS: Readonly<Record<MatrixRoute['kind'], 'room' | 'alias' | 'user'>> = {
  matrixRoom: 'room',
  matrixAlias: 'alias',
  matrixUser: 'user',
};

/** {@link segments} percent-decoded, or null when an escape is malformed. */
function decodeAll(segments: readonly string[]): readonly string[] | null {
  try {
    return segments.map((segment) => decodeURIComponent(segment));
  } catch {
    return null;
  }
}

/** The parts of a matrix.to {@link url}: `#/<id>[/<event>]` and its query; null when it is not one. */
function matrixToParts(url: string): Parts | null {
  const match = MATRIX_TO.exec(url);
  const [, path = '', query = ''] = match ?? [];
  const decoded = match === null ? null : decodeAll(path.split('/'));
  const [first = '', event, ...extra] = decoded ?? [];
  return decoded === null || extra.length > 0 ? null : { first, event, query };
}

/** The event id a `matrix:` URI's `e/<event>` tail names, or the refusal. */
function uriEvent(marker: string | undefined, name: string | undefined): string | undefined | null {
  if (marker === undefined) {
    return undefined;
  }
  return marker === 'e' && name !== undefined && name !== '' ? `$${name}` : null;
}

/** The decoded path segments and the query of a `matrix:` {@link uri}; no segments when it is not one. */
function uriSegments(uri: string): {
  readonly segments: readonly string[];
  readonly query: string;
} {
  const [, path = '', query = ''] = MATRIX_URI.exec(uri) ?? [];
  return { segments: decodeAll(path.split('/')) ?? [], query };
}

/** The parts of a `matrix:` {@link uri}: its type word and name become one identifier; null when it is not one. */
function matrixUriParts(uri: string): Parts | null {
  const { segments, query } = uriSegments(uri);
  const [type = '', name = '', marker, event, ...extra] = segments;
  const sigil = URI_SIGILS.get(type);
  const tail = uriEvent(marker, event);
  if (sigil === undefined || tail === null || extra.length > 0) {
    return null;
  }
  return name === '' ? null : { first: `${sigil}${name}`, event: tail, query };
}

/** The link {@link first} and {@link event} spell, without its servers; null when they are no identifiers. */
function classify(first: string, event: string | undefined): Omit<MatrixLink, 'via'> | null {
  const route = parseMatrixSegments(first, undefined);
  if (route === null) {
    return null;
  }
  if (event === undefined) {
    return { kind: KINDS[route.kind], id: route.value };
  }
  return route.kind === 'matrixUser' || !EVENT_ID.test(event)
    ? null
    : { kind: 'event', id: route.value, eventId: event };
}

/** The servers {@link query} asks to join through, in order, none empty. */
function viaOf(query: string): readonly string[] {
  return new URLSearchParams(query).getAll('via').filter((server) => server !== '');
}

/**
 * What the matrix.to link or `matrix:` URI {@link url} points at, or null for
 * anything else: another host or scheme, a bad identifier, an event on a user.
 */
export function parseMatrixLink(url: string): MatrixLink | null {
  const text = url.trim();
  const parts = matrixToParts(text) ?? matrixUriParts(text);
  const link = parts === null ? null : classify(parts.first, parts.event);
  return parts === null || link === null ? null : { ...link, via: viaOf(parts.query) };
}

/** The Matrix hash route that opens {@link link}: an event in an alias opens the alias, which has no event route. */
export function matrixLinkRoute(link: Pick<MatrixLink, 'id' | 'eventId'>): MatrixRoute {
  if (link.id.startsWith('@')) {
    return { kind: 'matrixUser', value: link.id };
  }
  if (link.id.startsWith('#')) {
    return { kind: 'matrixAlias', value: link.id };
  }
  return link.eventId === undefined
    ? { kind: 'matrixRoom', value: link.id }
    : { kind: 'matrixRoom', value: link.id, event: link.eventId };
}

/** The `via=<server>` query of {@link servers}, `?` first; empty for none. */
function viaQuery(servers: readonly string[]): string {
  const pairs = servers.map((server) => `via=${encodeURIComponent(server).replaceAll('%3A', ':')}`);
  return pairs.length === 0 ? '' : `?${pairs.join('&')}`;
}

/** The matrix.to permalink of {@link link}: `https://matrix.to/#/<id>[/<event>][?via=<server>…]`. */
export function matrixToLink(link: Pick<MatrixLink, 'id' | 'eventId' | 'via'>): string {
  return `https://matrix.to/${formatMatrixRoute(matrixLinkRoute(link))}${viaQuery(link.via)}`;
}
