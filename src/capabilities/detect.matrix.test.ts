/**
 * Tests that instance detection carries the Matrix homeserver the instance
 * publishes (decision 5) into the profile's capabilities, next to the
 * documents it reads anyway, over the shared MSW server.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { detectInstance } from './detect';
import versionsFixture from '../api/fixtures/matrix/versions.json';
import { NODEINFO_REL_21 } from '../api/nodeinfo';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';

/** Serves {@link body} at {@link ORIGIN}${path}. */
function serve(path: string, body: Record<string, unknown>): void {
  server.use(http.get(`${ORIGIN}${path}`, () => HttpResponse.json(body)));
}

/** Serves a bare Wired instance whose homeserver is at {@link baseUrl}. */
function serveInstance(baseUrl: string): void {
  const link = { rel: NODEINFO_REL_21, href: `${ORIGIN}/nodeinfo/2.1` };
  serve('/.well-known/nodeinfo', { links: [link] });
  serve('/nodeinfo/2.1', { version: '2.1', software: { name: 'Wired' }, metadata: {} });
  serve('/api/v1/instance', { title: 'Lounge', version: '2.7.2' });
  serve('/api/v2/instance', { title: 'Lounge', version: '2.7.2' });
  serve('/.well-known/matrix/client', { 'm.homeserver': { base_url: baseUrl } });
}

describe('detectInstance matrix', () => {
  it('adds the Matrix homeserver the instance publishes', async () => {
    serveInstance(ORIGIN);
    serve('/_matrix/client/versions', versionsFixture);

    const result = await detectInstance(ORIGIN);

    expect(result.ok && result.value.capabilities.matrix).toStrictEqual({
      baseUrl: ORIGIN,
      versions: ['v1.1', 'v1.11', 'v1.12', 'v1.13', 'v1.14', 'v1.15'],
      unstableFeatures: { 'org.example.my_feature': true },
    });
  });

  it('has no Matrix when the homeserver is on another origin', async () => {
    serveInstance('https://matrix.elsewhere.example');

    const result = await detectInstance(ORIGIN);

    expect(result.ok && result.value.capabilities.matrix).toBeNull();
  });
});
