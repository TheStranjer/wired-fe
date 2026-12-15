/**
 * Tests for the Connected admin config endpoints over the shared MSW server:
 * the answer is mapped, a change sends one tuple and reads both keys again,
 * and each refusal is classified.
 */
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { type AdminConfigError, getConnectedAdmin, setConnectedAdmin } from './adminConfig';
import { err, ok } from '../../lib/result';
import { server } from '../../test/server';
import { fromConfigs } from '../adminConfigWire';
import wiredFixture from '../fixtures/adminConfig/wired.json';

const SESSION = { origin: 'https://wired.example', token: 'secret' };

const CONFIG_URL = `${SESSION.origin}/api/v1/pleroma/admin/config`;

/** What the recorded answer maps to. */
const CONFIG = fromConfigs(wiredFixture.configs, false);

/** A change to one crawl budget. */
const CHANGE = { key: ':peer_crawl', subkey: 'hourly_budget', value: 1000 } as const;

/** One request the endpoint saw. */
type Call = { readonly method: string; readonly body: unknown };

/** Answers every config request with {@link body}; returns the requests seen. */
function serve(body: object, status = 200): Call[] {
  const calls: Call[] = [];
  server.use(
    http.all(CONFIG_URL, async ({ request }) => {
      const text = await request.text();
      const sent: unknown = text === '' ? null : JSON.parse(text);
      calls.push({ method: request.method, body: sent });
      return HttpResponse.json(body, { status });
    }),
  );
  return calls;
}

describe(getConnectedAdmin, () => {
  it('maps the answer', async () => {
    serve(wiredFixture);

    await expect(getConnectedAdmin(SESSION)).resolves.toStrictEqual(ok(CONFIG));
  });

  it('drops entries that are not ones and assumes no reboot', async () => {
    serve({ configs: [null, { group: ':wired' }, ...wiredFixture.configs] });

    await expect(getConnectedAdmin(SESSION)).resolves.toStrictEqual(ok(CONFIG));
  });

  it('passes a network failure through', async () => {
    server.use(http.get(CONFIG_URL, () => HttpResponse.error()));

    await expect(getConnectedAdmin(SESSION)).resolves.toMatchObject({
      ok: false,
      error: { kind: 'network' },
    });
  });
});

describe(setConnectedAdmin, () => {
  it('posts the one subkey, then reads both keys again', async () => {
    const calls = serve(wiredFixture);

    await expect(setConnectedAdmin(SESSION, CHANGE)).resolves.toStrictEqual(ok(CONFIG));

    expect(calls).toStrictEqual([
      {
        method: 'POST',
        body: {
          configs: [
            { group: ':wired', key: ':peer_crawl', value: [{ tuple: [':hourly_budget', 1000] }] },
          ],
        },
      },
      { method: 'GET', body: null },
    ]);
  });

  it('refuses a value out of range without a request', async () => {
    const calls = serve(wiredFixture);

    await expect(setConnectedAdmin(SESSION, { ...CHANGE, value: -1 })).resolves.toMatchObject({
      ok: false,
      error: { kind: 'refused' },
    });

    expect(calls).toStrictEqual([]);
  });

  it.each<[number, string, AdminConfigError]>([
    [400, 'Config not allowed: :wired/:connected', { kind: 'notAllowed' }],
    [400, 'hourly_budget is bad', { kind: 'refused', message: 'hourly_budget is bad' }],
    [422, 'hourly_budget is bad', { kind: 'refused', message: 'hourly_budget is bad' }],
    [403, 'Forbidden', { kind: 'http', status: 403, message: 'Forbidden' }],
  ])('classifies a %i saying %s', async (status, message, error) => {
    serve({ error: message }, status);

    await expect(setConnectedAdmin(SESSION, CHANGE)).resolves.toStrictEqual(err(error));
  });
});
