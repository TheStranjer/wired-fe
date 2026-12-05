/**
 * What a notification filter asks the server for. Filtering is server-side, so
 * a page holds only the wanted kinds: Mastodon and Wired take `types[]`,
 * Pleroma and Akkoma `include_types[]`. The dialect is chosen here and nowhere
 * above. Each filter names internal kinds; this module maps them to the
 * backend's own type names.
 */

import type { NotificationFilter } from '../../lib/notificationFilter';
import type { NotificationKind } from '../schemas/notification';

/** The kinds each filter lets through; `all` names none because it narrows nothing. */
const FILTER_KINDS: Readonly<Record<NotificationFilter, readonly NotificationKind[]>> = {
  all: [],
  mentions: ['mention', 'quote'],
  boosts: ['reblog'],
  favourites: ['favourite'],
  follows: ['follow', 'follow_request'],
  polls: ['poll'],
  reactions: ['reaction'],
};

/** The type parameter of a filtered list request; empty for no filter. */
export type NotificationTypeQuery = {
  readonly types?: readonly string[];
  readonly includeTypes?: readonly string[];
};

/** The wire name of {@link kind}: only the reaction's differs from the kind itself. */
function typeName(kind: NotificationKind): string {
  return kind === 'reaction' ? 'pleroma:emoji_reaction' : kind;
}

/** Whether a notification of {@link kind} belongs under {@link filter}. */
export function matchesFilter(filter: NotificationFilter, kind: NotificationKind): boolean {
  return filter === 'all' || FILTER_KINDS[filter].includes(kind);
}

/**
 * The query that narrows a list to {@link filter} on a server of
 * {@link backend} (null while unknown). Pleroma and Akkoma have no quote
 * notification and refuse type names they do not know, so they are not asked
 * for one.
 */
export function notificationTypeQuery(
  filter: NotificationFilter,
  backend: string | null,
): NotificationTypeQuery {
  if (filter === 'all') {
    return {};
  }
  if (backend === 'pleroma' || backend === 'akkoma') {
    const kinds = FILTER_KINDS[filter].filter((kind) => kind !== 'quote');
    return { includeTypes: kinds.map(typeName) };
  }
  return { types: FILTER_KINDS[filter].map(typeName) };
}
