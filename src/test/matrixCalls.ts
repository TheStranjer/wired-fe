/**
 * Test helpers for the raw Matrix endpoints. {@link recordCalls} serves one
 * fixed answer for every `/_matrix/client/*` call and records the method, path,
 * query, headers and request body byte for byte. {@link answerMatrix} is the
 * JSON-level variant for the room endpoints: it answers with one JSON body and
 * records the raw (still percent-encoded) path, the query and the parsed body.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';

import { server } from './server';
import type { MatrixSession } from '../api/matrix/request';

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

/** The homeserver base URL of {@link answerMatrix}. */
const MATRIX_BASE = 'https://matrix.example';

/** The session that talks to {@link answerMatrix}'s homeserver. */
export const MATRIX_SESSION: MatrixSession = { baseUrl: MATRIX_BASE, token: 'tok' };

/** One call {@link answerMatrix}'s homeserver received. */
export type MatrixCall = {
  readonly method: string;
  /** The path after `/_matrix/client`, exactly as sent. */
  readonly path: string;
  /** The query string with its `?`, or the empty string. */
  readonly search: string;
  /** The parsed JSON body, or null when there was none. */
  readonly body: unknown;
};

/** Answers every Matrix call with {@link response} (status 200 unless told otherwise) and returns the list the calls are recorded in. */
export function answerMatrix(response: unknown, status = 200): MatrixCall[] {
  const calls: MatrixCall[] = [];
  server.use(
    http.all(`${MATRIX_BASE}/_matrix/client/*`, async ({ request }) => {
      const url = new URL(request.url);
      const text = await request.text();
      const body: unknown = text === '' ? null : JSON.parse(text);
      calls.push({
        method: request.method,
        path: url.pathname.replace('/_matrix/client', ''),
        search: url.search,
        body,
      });
      return HttpResponse.json(response as JsonBodyType, { status });
    }),
  );
  return calls;
}
