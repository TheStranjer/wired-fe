/**
 * A fake instance on the shared MSW server for the detection tests (decision
 * 5): NodeInfo behind its discovery link and the two instance documents, each
 * of which fails the test if it is asked for with a token.
 */
import { HttpResponse, http } from 'msw';
import { expect } from 'vitest';

import { server } from './server';
import { NODEINFO_REL_21 } from '../api/nodeinfo';

/** The origin of the fake instance. */
export const ORIGIN = 'https://wired.example';

/** Where the NodeInfo discovery document is served. */
export const DISCOVERY_PATH = '/.well-known/nodeinfo';

const NODEINFO_PATH = '/nodeinfo/2.1';

/** Where the v1 instance document is served. */
export const V1_PATH = '/api/v1/instance';

/** Where the v2 instance document is served. */
export const V2_PATH = '/api/v2/instance';

/** The title of the instance under test, and the hostname of {@link ORIGIN}. */
export const TITLE = 'The Wired Lounge';

/** How a served document answers: its status, and the gate its request waits at. */
type Serving = { readonly status?: number; readonly hold?: () => Promise<void> };

/** Fails unless {@link request} was sent without a bearer token. */
function expectAnonymous(request: Request): void {
  expect(request.headers.has('Authorization')).toBe(false);
}

/** Serves {@link body} at {@link ORIGIN}${path}, answering as {@link serving} says. */
export function serve(path: string, body: Record<string, unknown>, serving: Serving = {}): void {
  const gate = serving.hold;
  server.use(
    http.get(`${ORIGIN}${path}`, async ({ request }) => {
      expectAnonymous(request);
      if (gate !== undefined) {
        await gate();
      }

      return HttpResponse.json(
        body,
        serving.status === undefined ? {} : { status: serving.status },
      );
    }),
  );
}

/** Serves {@link TITLE} on both instance documents. */
export function serveTitles(): void {
  serve(V1_PATH, { title: TITLE, version: '2.7.2' });
  serve(V2_PATH, { title: TITLE, version: '2.7.2' });
}

/**
 * Serves a NodeInfo document naming {@link software} behind the discovery link.
 * Only discovery waits at {@link serving}'s gate: the document follows it.
 */
export function serveNodeInfo(
  software: string,
  metadata: Record<string, unknown> = {},
  serving: Serving = {},
): void {
  serve(
    DISCOVERY_PATH,
    { links: [{ rel: NODEINFO_REL_21, href: `${ORIGIN}${NODEINFO_PATH}` }] },
    serving,
  );
  serve(NODEINFO_PATH, { version: '2.1', software: { name: software }, metadata });
}
