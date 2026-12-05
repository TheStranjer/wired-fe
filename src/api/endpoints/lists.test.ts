/**
 * The list endpoints over the shared MSW server: each backend's recorded lists
 * parse to one shape, every call sends the method, path and body it should,
 * members are read whole across pages, a refused add keeps the server's words
 * and the list timeline pages like home.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import {
  accountLists,
  addListMembers,
  createList,
  deleteList,
  getLists,
  listMembers,
  listTimeline,
  removeListMembers,
  updateList,
} from './lists';
import { err, ok } from '../../lib/result';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import mastodonFixture from '../fixtures/lists/mastodon.json';
import pleromaFixture from '../fixtures/lists/pleroma.json';
import wiredFixture from '../fixtures/lists/wired.json';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';
const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };
const LISTS = `${ORIGIN}/api/v1/lists`;

/** An account as a members page carries it. */
function member(id: string): unknown {
  return status(id, { account: { ...status(id).account, id } }).account;
}

/** What the server was asked: method, path with query, and JSON body. */
type Asked = readonly [method: string, path: string, body: unknown];

/** Records every request to {@link url}, answering {@link answer}. */
function recording(url: string, answer: object): Asked[] {
  const asked: Asked[] = [];
  server.use(
    http.all(url, async ({ request }) => {
      const { pathname, search } = new URL(request.url);
      const text = await request.text();
      asked.push([request.method, `${pathname}${search}`, text === '' ? null : JSON.parse(text)]);
      return HttpResponse.json(answer);
    }),
  );
  return asked;
}

const FRIENDS = { id: '1', title: 'Friends', replies_policy: null, exclusive: false };

/** Serves the members of list 1 in two pages, recording each request's query. */
function serveMemberPages(): string[] {
  const queries: string[] = [];
  server.use(
    http.get(`${LISTS}/1/accounts`, ({ request }) => {
      const { search, searchParams } = new URL(request.url);
      queries.push(search);
      if (searchParams.get('max_id') === null) {
        return HttpResponse.json([member('5')], {
          headers: { Link: `<${LISTS}/1/accounts?max_id=5>; rel="next"` },
        });
      }
      return HttpResponse.json([member('4')]);
    }),
  );
  return queries;
}

describe(getLists, () => {
  it.each([
    {
      backend: 'mastodon',
      fixture: mastodonFixture,
      policies: ['followed', 'none'],
      exclusive: [false, true],
    },
    {
      backend: 'pleroma',
      fixture: pleromaFixture,
      policies: [null, null],
      exclusive: [false, false],
    },
    {
      backend: 'wired',
      fixture: wiredFixture,
      policies: ['list', null],
      exclusive: [false, false],
    },
  ])('maps the $backend lists to one shape', async ({ fixture, policies, exclusive }) => {
    server.use(http.get(LISTS, () => HttpResponse.json(fixture)));

    const result = await getLists(SESSION);

    expect(result).toStrictEqual(
      ok(
        fixture.map((list, index) => ({
          id: list.id,
          title: list.title,
          replies_policy: policies[index],
          exclusive: exclusive[index],
        })),
      ),
    );
  });
});

describe('changing lists', () => {
  it('makes a list from its title and replies policy', async () => {
    const asked = recording(LISTS, { id: '1', title: 'Friends' });

    const result = await createList(SESSION, { title: 'Friends', replies_policy: 'none' });

    expect(result).toStrictEqual(ok(FRIENDS));
    expect(asked).toStrictEqual([
      ['POST', '/api/v1/lists', { title: 'Friends', replies_policy: 'none' }],
    ]);
  });

  it('renames a list, its id escaped', async () => {
    const asked = recording(`${LISTS}/:id`, { id: '1', title: 'Friends' });

    const result = await updateList(SESSION, 'a/b', { title: 'Friends' });

    expect(result).toStrictEqual(ok(FRIENDS));
    expect(asked).toStrictEqual([['PUT', '/api/v1/lists/a%2Fb', { title: 'Friends' }]]);
  });

  it('deletes a list', async () => {
    const asked = recording(`${LISTS}/:id`, {});

    const result = await deleteList(SESSION, '1');

    expect(result).toStrictEqual(ok(null));
    expect(asked).toStrictEqual([['DELETE', '/api/v1/lists/1', null]]);
  });

  it('adds and removes members', async () => {
    const asked = recording(`${LISTS}/1/accounts`, {});

    await addListMembers(SESSION, '1', ['5']);
    await removeListMembers(SESSION, '1', ['6']);

    expect(asked).toStrictEqual([
      ['POST', '/api/v1/lists/1/accounts', { account_ids: ['5'] }],
      ['DELETE', '/api/v1/lists/1/accounts', { account_ids: ['6'] }],
    ]);
  });

  it('passes on the 422 of adding somebody not followed', async () => {
    server.use(
      http.post(`${LISTS}/1/accounts`, () =>
        HttpResponse.json({ error: 'You must follow them first' }, { status: 422 }),
      ),
    );

    const result = await addListMembers(SESSION, '1', ['5']);

    expect(result).toMatchObject(
      err({ kind: 'http', status: 422, message: 'You must follow them first' }),
    );
  });
});

describe(listMembers, () => {
  it('asks for all of them and follows the Link header of a server that pages', async () => {
    const queries = serveMemberPages();

    const result = await listMembers(SESSION, '1');

    expect(result.ok && result.value.map((account) => account.id)).toStrictEqual(['5', '4']);
    expect(queries).toStrictEqual(['?limit=0', '?max_id=5']);
  });

  it('stops at an empty page that still names a next one', async () => {
    server.use(
      http.get(`${LISTS}/1/accounts`, () =>
        HttpResponse.json([], { headers: { Link: `<${LISTS}/1/accounts?max_id=1>; rel="next"` } }),
      ),
    );

    await expect(listMembers(SESSION, '1')).resolves.toStrictEqual(ok([]));
  });

  it('answers the failure of a page', async () => {
    server.use(
      http.get(`${LISTS}/1/accounts`, () =>
        HttpResponse.json({ error: 'Record not found' }, { status: 404 }),
      ),
    );

    await expect(listMembers(SESSION, '1')).resolves.toMatchObject({ ok: false });
  });
});

describe('reading around lists', () => {
  it('asks which lists hold an account', async () => {
    const asked = recording(`${ORIGIN}/api/v1/accounts/5/lists`, [{ id: '1', title: 'Friends' }]);

    const result = await accountLists(SESSION, '5');

    expect(result).toStrictEqual(ok([FRIENDS]));
    expect(asked).toStrictEqual([['GET', '/api/v1/accounts/5/lists', null]]);
  });

  it('pages the list timeline like home', async () => {
    const asked = recording(`${ORIGIN}/api/v1/timelines/list/1`, [status('3')]);

    const result = await listTimeline(SESSION, '1', { limit: 20 });

    expect(result.ok && result.value.items.map((item) => item.id)).toStrictEqual(['3']);
    expect(asked).toStrictEqual([['GET', '/api/v1/timelines/list/1?limit=20', null]]);
  });
});
