/**
 * The engagement endpoints (WFE-458): favourites and boosts against recorded
 * Wired and Mastodon answers, paged by the `Link` header's cursor, and
 * reactions against recorded Wired and Pleroma ones, custom emoji `url`
 * included.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { favouritedBy, rebloggedBy, statusReactions } from './statusEngagement';
import { server } from '../../test/server';
import mastodon from '../fixtures/engagement/mastodon.json';
import pleroma from '../fixtures/engagement/pleroma.json';
import wired from '../fixtures/engagement/wired.json';
import type { Page } from '../page';
import type { PageCursor } from '../pagination';
import type { ApiSession } from '../session';

function sessionOf(name: string): ApiSession {
  return { origin: `https://${name}.example`, token: 'secret' };
}

/** The value of a successful answer; throws on a failure. */
function valueOf<T>(result: { readonly ok: true; readonly value: T } | { readonly ok: false }): T {
  if (!result.ok) {
    throw new Error('expected an answer');
  }
  return result.value;
}

/** The cursor of the page older than {@link page}; throws when it has none. */
function olderCursor(page: Page<unknown>): PageCursor {
  if (page.links.next === null) {
    throw new Error('expected an older page');
  }
  return page.links.next;
}

const PAGED = [
  { name: 'wired', fixture: wired, cursor: '9001', acct: 'alice' },
  { name: 'mastodon', fixture: mastodon, cursor: '9002', acct: 'bob@remote.example' },
] as const;

const LISTS = [
  { path: 'favourited_by', read: favouritedBy },
  { path: 'reblogged_by', read: rebloggedBy },
] as const;

describe.each(PAGED)('who engaged on $name', ({ name, fixture, cursor, acct }) => {
  const session = sessionOf(name);

  it.each(LISTS)('pages $path by the Link cursor', async ({ path, read }) => {
    const asked: string[] = [];
    server.use(
      http.get(`${session.origin}/api/v1/statuses/a%2F1/${path}`, ({ request }) => {
        asked.push(new URL(request.url).searchParams.get('max_id') ?? 'first');

        return HttpResponse.json(fixture.accounts, { headers: { Link: fixture.link } });
      }),
    );

    const first = valueOf(await read(session, 'a/1'));
    await read(session, 'a/1', { cursor: olderCursor(first) });

    expect(first.items.map((account) => account.acct)).toStrictEqual([acct]);
    expect(asked).toStrictEqual(['first', cursor]);
  });
});

describe.each([
  { name: 'wired', fixture: wired },
  { name: 'pleroma', fixture: pleroma },
])('the reactions on $name', ({ name, fixture }) => {
  const session = sessionOf(name);

  it('reads each emoji with its count, its accounts and a custom url', async () => {
    server.use(
      http.get(`${session.origin}/api/v1/pleroma/statuses/a%2F1/reactions`, () => {
        return HttpResponse.json(fixture.reactions);
      }),
    );

    const reactions = valueOf(await statusReactions(session, 'a/1'));

    expect(reactions.map(({ name: emoji, count, url }) => [emoji, count, url])).toStrictEqual(
      fixture.reactions.map((entry) => [entry.name, entry.count, entry.url ?? null]),
    );
    expect(reactions[0]?.accounts).toHaveLength(1);
  });
});
