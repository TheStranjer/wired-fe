/**
 * The follow list endpoints against recorded Wired, Mastodon and Pleroma
 * answers: the path and page query, paging by the `Link` header's follow-id
 * cursor rather than an account id, a 403 read as `hidden`, and any other
 * failure handed back.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { type AccountList, accountFollowers, accountFollowing } from './accountLists';
import type { Result } from '../../lib/result';
import { server } from '../../test/server';
import type { ApiError } from '../errors';
import mastodon from '../fixtures/accountList/mastodon.json';
import pleroma from '../fixtures/accountList/pleroma.json';
import wired from '../fixtures/accountList/wired.json';
import type { Page, PageRequest } from '../page';
import type { Account } from '../schemas/account';
import type { ApiSession } from '../session';

const BACKENDS = [
  { name: 'wired', fixture: wired, cursor: '7001', handle: 'alice' },
  { name: 'mastodon', fixture: mastodon, cursor: '7002', handle: 'bob@remote.example' },
  { name: 'pleroma', fixture: pleroma, cursor: 'AzQ7004', handle: 'carol' },
] as const;

const LISTS = [
  { which: 'followers', read: accountFollowers },
  { which: 'following', read: accountFollowing },
] as const;

function sessionOf(name: string): ApiSession {
  return { origin: `https://${name}.example`, token: 'secret' };
}

/** The page a read answered, failing the test when it answered none. */
function pageOf(result: Result<AccountList, ApiError>): Page<Account> {
  if (!result.ok || result.value === 'hidden') {
    throw new Error('expected a page of accounts');
  }
  return result.value;
}

/** The request for the page older than {@link page}, by its own cursor. */
function olderThan(page: Page<Account>): PageRequest {
  if (page.links.next === null) {
    throw new Error('expected an older page');
  }
  return { cursor: page.links.next };
}

describe.each(BACKENDS)('the follow lists of $name', ({ name, fixture, cursor, handle }) => {
  const session = sessionOf(name);

  it.each(LISTS)('pages $which by the Link cursor, not by account ids', async (list) => {
    const asked: string[] = [];
    server.use(
      http.get(`${session.origin}/api/v1/accounts/a%2F1/${list.which}`, ({ request }) => {
        asked.push(new URL(request.url).searchParams.get('max_id') ?? 'first');

        return HttpResponse.json(fixture.accounts, { headers: { Link: fixture.link } });
      }),
    );

    const first = pageOf(await list.read(session, 'a/1'));
    await list.read(session, 'a/1', olderThan(first));

    expect(first.items.map((account) => account.acct)).toStrictEqual([handle]);
    expect(asked).toStrictEqual(['first', cursor]);
  });

  it.each(LISTS)('reads a 403 on $which as hidden', async (list) => {
    server.use(
      http.get(`${session.origin}/api/v1/accounts/1/${list.which}`, () => {
        return HttpResponse.json(fixture.hidden, { status: 403 });
      }),
    );

    await expect(list.read(session, '1')).resolves.toStrictEqual({ ok: true, value: 'hidden' });
  });
});

describe('a follow list that fails otherwise', () => {
  it('hands the error back', async () => {
    const session = sessionOf('wired');
    server.use(
      http.get(`${session.origin}/api/v1/accounts/1/followers`, () => {
        return HttpResponse.json({ error: 'boom' }, { status: 500 });
      }),
    );

    await expect(accountFollowers(session, '1')).resolves.toMatchObject({
      ok: false,
      error: { kind: 'http', status: 500 },
    });
  });
});
