/**
 * Tests for the report endpoints (decision 24) over the shared MSW server,
 * with the Wired, Mastodon and Pleroma fixtures: the body carries only the
 * fields given, the rules parse, and a 404 means no rules.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { type NewReport, createReport, instanceRules } from './reports';
import { err, ok } from '../../lib/result';
import { server } from '../../test/server';
import mastodonFixture from '../fixtures/reports/mastodon.json';
import pleromaFixture from '../fixtures/reports/pleroma.json';
import wiredFixture from '../fixtures/reports/wired.json';
import type { ApiSession } from '../session';

const ORIGIN = 'https://wired.example';

const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };

const FIXTURES = [
  ['Wired', wiredFixture],
  ['Mastodon', mastodonFixture],
  ['Pleroma', pleromaFixture],
] as const;

/** Answers reports with {@link body}; returns the requests seen. */
function serveReports(body: JsonBodyType, status = 200): Request[] {
  const seen: Request[] = [];
  server.use(
    http.post(`${ORIGIN}/api/v1/reports`, ({ request }) => {
      seen.push(request.clone());
      return HttpResponse.json(body, { status });
    }),
  );
  return seen;
}

/** Answers the rules with {@link body}. */
function serveRules(body: JsonBodyType, status = 200): void {
  server.use(
    http.get(`${ORIGIN}/api/v1/instance/rules`, () => HttpResponse.json(body, { status })),
  );
}

describe(createReport, () => {
  it.each(FIXTURES)('succeeds on the %s answer', async (_backend, fixture) => {
    serveReports(fixture.report);

    await expect(createReport(SESSION, { accountId: '9' })).resolves.toStrictEqual(
      ok(fixture.report),
    );
  });

  it.each<readonly [string, NewReport, Record<string, unknown>]>([
    ['a minimal report', { accountId: '9' }, { account_id: '9' }],
    [
      'posts and a comment',
      { accountId: '9', statusIds: ['1', '2'], comment: 'spam' },
      { account_id: '9', status_ids: ['1', '2'], comment: 'spam' },
    ],
    [
      'forward, a category and rules',
      { accountId: '9', forward: true, category: 'violation', ruleIds: ['2'] },
      { account_id: '9', forward: true, category: 'violation', rule_ids: ['2'] },
    ],
  ])('posts %s', async (_name, report, body) => {
    const seen = serveReports(wiredFixture.report);

    await createReport(SESSION, report);

    expect(seen[0]?.headers.get('Authorization')).toBe('Bearer secret');
    await expect(seen[0]?.json()).resolves.toStrictEqual(body);
  });

  it('passes the server message of a refusal on', async () => {
    serveReports({ error: 'Comment too long' }, 422);

    await expect(createReport(SESSION, { accountId: '9' })).resolves.toStrictEqual(
      err({ kind: 'http', status: 422, message: 'Comment too long' }),
    );
  });
});

describe(instanceRules, () => {
  it.each(FIXTURES)('reads the %s rules', async (_backend, fixture) => {
    serveRules(fixture.rules);

    await expect(instanceRules(SESSION)).resolves.toMatchObject(
      ok([
        { id: '1', text: 'Be kind.' },
        { id: '2', text: 'No spam.' },
      ]),
    );
  });

  it('reads a missing or null hint as empty', async () => {
    serveRules([
      { id: '1', text: 'a' },
      { id: '2', text: 'b', hint: null },
    ]);

    await expect(instanceRules(SESSION)).resolves.toStrictEqual(
      ok([
        { id: '1', text: 'a', hint: '' },
        { id: '2', text: 'b', hint: '' },
      ]),
    );
  });

  it('reads a 404 as no rules', async () => {
    serveRules({ error: 'Not Found' }, 404);

    await expect(instanceRules(SESSION)).resolves.toStrictEqual(ok([]));
  });

  it('returns any other failure', async () => {
    serveRules({ error: 'Boom' }, 500);

    await expect(instanceRules(SESSION)).resolves.toStrictEqual(
      err({ kind: 'http', status: 500, message: 'Boom' }),
    );
  });
});
