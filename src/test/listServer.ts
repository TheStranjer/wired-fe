/**
 * A stand-in instance's lists for the list tests (AGENTS.md "Testing"): two
 * lists, one followed account `bob`, and every list call answered and recorded
 * as `METHOD path body`.
 */
import { HttpResponse, http } from 'msw';

import { status } from './fixtures';
import { server } from './server';

/** The instance the lists live on. */
export const LIST_ORIGIN = 'https://wired.example';

/** The two lists every account of the stand-in has. */
const FRIENDS = { id: '7', title: 'Close Friends' };
const WORK = { id: '8', title: 'Work' };

/** The two lists as the app holds them once read. */
export const KEPT_LISTS = [FRIENDS, WORK].map((list) => ({
  ...list,
  replies_policy: null,
  exclusive: false,
}));

/** The account `@bob`, the one member of every list. */
export const MEMBER = { ...status('1').account, id: '5', acct: 'bob', display_name: 'Bob' };

/** One request as the log keeps it. */
async function logged(request: Request): Promise<string> {
  const { pathname } = new URL(request.url);
  const body = await request.text();
  return `${request.method} ${pathname} ${body}`.trim();
}

/** The title a create or rename was sent. */
async function titleOf(request: Request): Promise<string> {
  const body: unknown = await request.clone().json();
  return typeof body === 'object' && body !== null && 'title' in body ? String(body.title) : '';
}

/** Serves the lists, adding every call but the plain reads of them to the answered log. */
export function serveLists(): string[] {
  const log: string[] = [];
  const lists = `${LIST_ORIGIN}/api/v1/lists`;
  const record = async (request: Request): Promise<void> => {
    log.push(await logged(request));
  };
  server.use(
    http.get(lists, () => HttpResponse.json([FRIENDS, WORK])),
    http.post(lists, async ({ request }) => {
      const title = await titleOf(request);
      await record(request);
      return HttpResponse.json({ id: '9', title });
    }),
    http.put(`${lists}/:id`, async ({ request, params }) => {
      const title = await titleOf(request);
      await record(request);
      return HttpResponse.json({ id: params['id'], title });
    }),
    http.delete(`${lists}/:id`, async ({ request }) => {
      await record(request);
      return HttpResponse.json({});
    }),
    http.get(`${lists}/:id/accounts`, () => HttpResponse.json([MEMBER])),
    http.all(`${lists}/:id/accounts`, async ({ request }) => {
      await record(request);
      return HttpResponse.json({});
    }),
    http.get(`${LIST_ORIGIN}/api/v1/accounts/lookup`, () => HttpResponse.json(MEMBER)),
    http.get(`${LIST_ORIGIN}/api/v1/accounts/5/lists`, () => HttpResponse.json([FRIENDS])),
  );
  return log;
}

/** Makes the next add be refused the way a server refuses an account that is not followed. */
export function refuseAdds(): void {
  server.use(
    http.post(`${LIST_ORIGIN}/api/v1/lists/:id/accounts`, () =>
      HttpResponse.json({ error: 'You are not following them' }, { status: 422 }),
    ),
  );
}
