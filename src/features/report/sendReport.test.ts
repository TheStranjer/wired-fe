/**
 * Tests for sending a report: ids of the reporting instance go as they are, a
 * post of another instance is found by its address, and each failure is words.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { sendReport } from './sendReport';
import type { NewReport } from '../../api/endpoints/reports';
import { err, ok } from '../../lib/result';
import type { ReportPost } from '../../state/report';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';

const ORIGIN = 'https://wired.example';

const SESSION = { origin: ORIGIN, token: 'secret' };

const HERE: ReportPost = { status: status('1'), origin: ORIGIN, checked: true };

const THERE: ReportPost = {
  status: status('7', { url: 'https://b.example/@x/7' }),
  origin: 'https://b.example',
  checked: false,
};

const NO_ADDRESS: ReportPost = { ...THERE, status: status('8') };

/** The report of account 9 with {@link statusIds}. */
function build(statusIds: readonly string[]): NewReport {
  return { accountId: '9', statusIds };
}

/** Serves the search and the report; returns what was asked. */
function serve(found: number, searchStatus = 200, reportStatus = 200): unknown[] {
  const asked: unknown[] = [];
  server.use(
    http.get(`${ORIGIN}/api/v2/search`, ({ request }) => {
      asked.push(new URL(request.url).searchParams.get('q'));
      const statuses = found === 0 ? [] : [status('99')];
      return HttpResponse.json(searchStatus === 200 ? { statuses } : { error: 'search down' }, {
        status: searchStatus,
      });
    }),
    http.post(`${ORIGIN}/api/v1/reports`, async ({ request }) => {
      asked.push(await request.json());
      return HttpResponse.json(reportStatus === 200 ? { id: '1' } : { error: 'refused' }, {
        status: reportStatus,
      });
    }),
  );
  return asked;
}

describe(sendReport, () => {
  it('looks up the posts of another instance by address', async () => {
    const asked = serve(1);

    await expect(sendReport(SESSION, [HERE, THERE, NO_ADDRESS], build)).resolves.toStrictEqual(
      ok(null),
    );
    expect(asked).toStrictEqual([
      'https://b.example/@x/7',
      'https://wired.example/n/8',
      { account_id: '9', status_ids: ['1', '99', '99'] },
    ]);
  });

  it('sends nothing when a post cannot be found', async () => {
    const asked = serve(0);

    await expect(sendReport(SESSION, [THERE], build)).resolves.toStrictEqual(
      err('A checked post could not be found on your server.'),
    );
    expect(asked).toHaveLength(1);
  });

  it('passes on a failed search and a refused report', async () => {
    serve(1, 500);

    await expect(sendReport(SESSION, [THERE], build)).resolves.toStrictEqual(
      err('HTTP 500: search down'),
    );

    serve(1, 200, 422);

    await expect(sendReport(SESSION, [HERE], build)).resolves.toStrictEqual(
      err('HTTP 422: refused'),
    );
  });
});
