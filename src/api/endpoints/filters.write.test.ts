/**
 * Tests for creating, updating and deleting v1 filters, over each backend's
 * recorded filter: the bodies sent, the answers parsed and a 422's message.
 */
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { createFilter, deleteFilter, type FilterInput, updateFilter } from './filters';
import { server } from '../../test/server';
import mastodon from '../fixtures/filter/mastodon.json';
import pleroma from '../fixtures/filter/pleroma.json';
import wired from '../fixtures/filter/wired.json';

const ORIGIN = 'https://wired.example';
const SESSION = { origin: ORIGIN, token: 't' };
const LIST = `${ORIGIN}/api/v1/filters`;
const INPUT: FilterInput = {
  phrase: 'lain',
  context: ['home', 'notifications'],
  irreversible: true,
  whole_word: false,
  expires_in: 3600,
};
const BACKENDS = [
  ['mastodon', mastodon[0]],
  ['pleroma', pleroma[0]],
  ['wired', wired[0]],
] as const;

describe.each(BACKENDS)('filter changes on %s', (_name, fixture) => {
  const id = String(fixture?.id);
  const parsed = { ...fixture, id };

  it('creates with the whole body and parses the answer', async () => {
    let body: unknown = null;
    server.use(
      http.post(LIST, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(fixture);
      }),
    );

    await expect(createFilter(SESSION, INPUT)).resolves.toStrictEqual({ ok: true, value: parsed });
    expect(body).toStrictEqual(INPUT);
  });

  it('updates its own path, sending a null expiry as null', async () => {
    let body: unknown = null;
    server.use(
      http.put(`${LIST}/${id}`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(fixture);
      }),
    );
    const input: FilterInput = { phrase: 'lain', context: ['public'], expires_in: null };

    const answer = await updateFilter(SESSION, id, input);

    expect(answer).toStrictEqual({ ok: true, value: parsed });
    expect(body).toStrictEqual(input);
  });

  it('deletes its own path', async () => {
    server.use(http.delete(`${LIST}/${id}`, () => HttpResponse.json({})));

    await expect(deleteFilter(SESSION, id)).resolves.toStrictEqual({ ok: true, value: null });
  });
});

describe('a refused filter', () => {
  it('surfaces the message of a 422', async () => {
    const error = "Validation failed: Phrase can't be blank";
    server.use(http.post(LIST, () => HttpResponse.json({ error }, { status: 422 })));

    const answer = await createFilter(SESSION, INPUT);

    expect(answer).toStrictEqual({
      ok: false,
      error: { kind: 'http', status: 422, message: error },
    });
  });
});
