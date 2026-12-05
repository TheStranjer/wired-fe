/**
 * Tests for the notification filter adapter: the parameter each backend takes,
 * the type names of every filter, and the request that leaves for each.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { matchesFilter, notificationTypeQuery } from './notificationFilter';
import { listNotifications } from './notifications';
import { NOTIFICATION_FILTERS, type NotificationFilter } from '../../lib/notificationFilter';
import { server } from '../../test/server';

const ORIGIN = 'https://wired.example';

/** The type names each filter asks Mastodon and Wired for. */
const TYPES: readonly (readonly [NotificationFilter, readonly string[]])[] = [
  ['mentions', ['mention', 'quote']],
  ['boosts', ['reblog']],
  ['favourites', ['favourite']],
  ['follows', ['follow', 'follow_request']],
  ['polls', ['poll']],
  ['reactions', ['pleroma:emoji_reaction']],
];

/** The query string one list request with {@link filter} on {@link backend} sends. */
async function sent(filter: NotificationFilter, backend: string): Promise<URLSearchParams> {
  let search = new URLSearchParams();
  server.use(
    http.get(`${ORIGIN}/api/v1/notifications`, ({ request }) => {
      search = new URL(request.url).searchParams;
      return HttpResponse.json([]);
    }),
  );
  await listNotifications(
    { origin: ORIGIN, token: 'never-logged' },
    notificationTypeQuery(filter, backend),
  );
  return search;
}

describe(notificationTypeQuery, () => {
  it.each(TYPES)('names the types of %s for Mastodon and Wired', (filter, types) => {
    expect(notificationTypeQuery(filter, 'mastodon')).toStrictEqual({ types });
    expect(notificationTypeQuery(filter, 'wired')).toStrictEqual({ types });
    expect(notificationTypeQuery(filter, null)).toStrictEqual({ types });
  });

  it.each(TYPES)('uses include_types for %s on Pleroma and Akkoma', (filter, types) => {
    const includeTypes = types.filter((type) => type !== 'quote');

    expect(notificationTypeQuery(filter, 'pleroma')).toStrictEqual({ includeTypes });
    expect(notificationTypeQuery(filter, 'akkoma')).toStrictEqual({ includeTypes });
  });

  it.each(['mastodon', 'wired', 'pleroma'])('narrows nothing for all on %s', async (backend) => {
    const search = await sent('all', backend);

    expect([...search.keys()]).toStrictEqual([]);
  });

  it.each(['mastodon', 'wired'])('sends types[] to %s', async (backend) => {
    const search = await sent('follows', backend);

    expect(search.getAll('types[]')).toStrictEqual(['follow', 'follow_request']);
    expect(search.has('include_types[]')).toBe(false);
  });

  it('sends include_types[] to Pleroma', async () => {
    const search = await sent('reactions', 'pleroma');

    expect(search.getAll('include_types[]')).toStrictEqual(['pleroma:emoji_reaction']);
    expect(search.has('types[]')).toBe(false);
  });
});

describe(matchesFilter, () => {
  it('lets everything through all, and only its own kinds through the rest', () => {
    expect(matchesFilter('all', 'other')).toBe(true);
    expect(matchesFilter('mentions', 'quote')).toBe(true);
    expect(matchesFilter('mentions', 'favourite')).toBe(false);
    expect(NOTIFICATION_FILTERS.filter((f) => matchesFilter(f, 'poll'))).toStrictEqual([
      'all',
      'polls',
    ]);
  });
});
