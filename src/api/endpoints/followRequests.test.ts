/**
 * The follow request endpoints over the shared MSW server, with one recorded
 * fixture per backend: the list and its `Link` paging, authorize and reject.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { answerFollowRequest, listFollowRequests } from './followRequests';
import { ok } from '../../lib/result';
import { server } from '../../test/server';
import mastodon from '../fixtures/followRequests/mastodon.json';
import pleroma from '../fixtures/followRequests/pleroma.json';
import wired from '../fixtures/followRequests/wired.json';
import { AccountSchema } from '../schemas/account';
import { RelationshipSchema } from '../schemas/relationship';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';
const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };
const LIST = `${ORIGIN}/api/v1/follow_requests`;

describe.each([
  ['Wired', wired],
  ['Mastodon', mastodon],
  ['Pleroma', pleroma],
])('follow requests on %s', (_backend, fixture) => {
  const accounts = fixture.accounts.map((account) => v.parse(AccountSchema, account));

  it('lists the accounts asking, with the next page cursor', async () => {
    server.use(
      http.get(LIST, () =>
        HttpResponse.json(fixture.accounts, {
          headers: { link: `<${LIST}?max_id=7>; rel="next"` },
        }),
      ),
    );

    await expect(listFollowRequests(SESSION)).resolves.toStrictEqual(
      ok({ items: accounts, links: { next: { max_id: '7' }, prev: null } }),
    );
  });

  it('sends the cursor and limit of a later page', async () => {
    let query = '';
    server.use(
      http.get(LIST, ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json([]);
      }),
    );

    await listFollowRequests(SESSION, { cursor: { max_id: '7' }, limit: 40 });

    expect(query).toBe('?max_id=7&limit=40');
  });

  it.each(['authorize', 'reject'] as const)('posts %s and parses the answer', async (action) => {
    let path = '';
    server.use(
      http.post(`${LIST}/:id/${action}`, ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json(fixture.relationship);
      }),
    );

    await expect(answerFollowRequest(SESSION, 'a/b', action)).resolves.toStrictEqual(
      ok(v.parse(RelationshipSchema, fixture.relationship)),
    );
    expect(path).toBe(`/api/v1/follow_requests/a%2Fb/${action}`);
  });
});
