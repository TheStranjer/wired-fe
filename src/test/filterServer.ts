/**
 * An instance's v1 filter endpoints for tests (WFE-457): a list that creates,
 * updates and deletes really change, and a record of the changes asked for.
 */
import { http, HttpResponse } from 'msw';

import { filterV1 } from './filterDesk';
import { server } from './server';
import type { FilterV1 } from '../api/schemas/filter';

/** One change the instance was asked for. */
type FilterCall = {
  readonly method: string;
  readonly id: string;
  readonly body: unknown;
  readonly auth: string | null;
};

/** What the instance saw. */
type FilterServer = {
  readonly calls: FilterCall[];
  /** How many times the list was read. */
  readonly reads: () => number;
};

/** Serve {@link initial} at {@link origin}. */
export function serveFilters(origin: string, initial: readonly FilterV1[]): FilterServer {
  const url = `${origin}/api/v1/filters`;
  let list = [...initial];
  let reads = 0;
  const calls: FilterCall[] = [];
  const record = async (request: Request, id: string): Promise<void> => {
    const text = await request.text();
    const body: unknown = text === '' ? null : JSON.parse(text);
    calls.push({ method: request.method, id, body, auth: request.headers.get('authorization') });
  };
  server.use(
    http.get(url, () => {
      reads += 1;
      return HttpResponse.json(list);
    }),
    http.post(url, async ({ request }) => {
      await record(request, '');
      const made = filterV1('made');
      list = [...list, made];
      return HttpResponse.json(made);
    }),
    http.put(`${url}/:id`, async ({ request, params }) => {
      const id = String(params['id']);
      await record(request, id);
      return HttpResponse.json(filterV1(id));
    }),
    http.delete(`${url}/:id`, async ({ request, params }) => {
      const id = String(params['id']);
      await record(request, id);
      list = list.filter((one) => one.id !== id);
      return HttpResponse.json({});
    }),
  );
  return { calls, reads: () => reads };
}

/** Make every `method` request on the filters of {@link origin} fail with {@link error}. */
export function refuseFilters(
  origin: string,
  method: 'get' | 'post' | 'delete',
  error: string,
): void {
  const url = `${origin}/api/v1/filters${method === 'delete' ? '/:id' : ''}`;
  server.use(http[method](url, () => HttpResponse.json({ error }, { status: 422 })));
}
