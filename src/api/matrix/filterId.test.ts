/**
 * Tests `filterIdFor`: one upload per account, the id kept in the store, and a
 * new upload when the homeserver no longer knows the stored id.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { WIRED_SYNC_FILTER } from './filter';
import { type FilterIdStore, filterIdFor } from './filterId';
import { server } from '../../test/server';

const BASE = 'https://matrix.example/_matrix/client/v3/user/%40alice%3Aexample.org/filter';
const SESSION = { baseUrl: 'https://matrix.example', token: 'tok', userId: '@alice:example.org' };
const KEY = 'filter:@alice:example.org';

/** A store over a Map, validating reads like the real one. */
function memoryStore(entries: Map<string, unknown>): FilterIdStore {
  return {
    get: (key, schema) => {
      const parsed = v.safeParse(schema, entries.get(key));
      return parsed.success ? parsed.output : undefined;
    },
    set: (key, value) => {
      entries.set(key, value);
      return true;
    },
  };
}

/** Serves the filter endpoints; returns the uploads seen. */
function serve(known: boolean): unknown[] {
  const uploads: unknown[] = [];
  server.use(
    http.post(BASE, async ({ request }) => {
      uploads.push(await request.json());
      return HttpResponse.json({ filter_id: `new${String(uploads.length)}` });
    }),
    http.get(`${BASE}/:id`, () =>
      known
        ? HttpResponse.json(WIRED_SYNC_FILTER)
        : HttpResponse.json({ errcode: 'M_NOT_FOUND', error: 'No such filter' }, { status: 404 }),
    ),
  );
  return uploads;
}

describe(filterIdFor, () => {
  it('uploads the filter once and remembers the id', async () => {
    const uploads = serve(true);
    const entries = new Map<string, unknown>();

    const first = await filterIdFor(SESSION, memoryStore(entries));
    const second = await filterIdFor(SESSION, memoryStore(entries));

    expect(first).toStrictEqual({ ok: true, value: 'new1' });
    expect(second).toStrictEqual({ ok: true, value: 'new1' });
    expect(uploads).toStrictEqual([WIRED_SYNC_FILTER]);
    expect(entries.get(KEY)).toBe('new1');
  });

  it('uploads again when the stored id is unknown to the homeserver', async () => {
    const uploads = serve(false);
    const entries = new Map<string, unknown>([[KEY, 'old']]);

    const result = await filterIdFor(SESSION, memoryStore(entries));

    expect(result).toStrictEqual({ ok: true, value: 'new1' });
    expect(uploads).toHaveLength(1);
    expect(entries.get(KEY)).toBe('new1');
  });

  it('returns any other failure of the check and keeps the stored id', async () => {
    server.use(http.get(`${BASE}/:id`, () => HttpResponse.json({}, { status: 500 })));
    const entries = new Map<string, unknown>([[KEY, 'old']]);

    const result = await filterIdFor(SESSION, memoryStore(entries));

    expect(result).toMatchObject({ ok: false, error: { kind: 'http', status: 500 } });
    expect(entries.get(KEY)).toBe('old');
  });

  it('stores nothing when the upload fails', async () => {
    server.use(http.post(BASE, () => HttpResponse.json({}, { status: 500 })));
    const entries = new Map<string, unknown>();

    const result = await filterIdFor(SESSION, memoryStore(entries));

    expect(result).toMatchObject({ ok: false });
    expect(entries.size).toBe(0);
  });
});
