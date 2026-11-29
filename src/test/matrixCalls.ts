/**
 * A test helper for the raw Matrix endpoints: serves one fixed answer for every
 * `/_matrix/client/*` call and records what was sent, so a test can assert the
 * method, path, query, headers and the request body byte for byte.
 */
import { http } from 'msw';

import { server } from './server';

/** One request as the homeserver saw it. */
export type SeenCall = {
  readonly method: string;
  /** The URL path as sent, percent-encoding included. */
  readonly path: string;
  readonly search: string;
  readonly body: string;
  readonly contentType: string | null;
  readonly authorization: string | null;
};

/** Answers every client-server call at {@link base} with {@link answer} and returns the list the calls are recorded into. */
export function recordCalls(base: string, answer: () => Response): SeenCall[] {
  const seen: SeenCall[] = [];
  server.use(
    http.all(`${base}/_matrix/client/*`, async ({ request }) => {
      const url = new URL(request.url);
      seen.push({
        method: request.method,
        path: url.pathname,
        search: url.search,
        body: await request.text(),
        contentType: request.headers.get('Content-Type'),
        authorization: request.headers.get('Authorization'),
      });
      return answer();
    }),
  );
  return seen;
}
