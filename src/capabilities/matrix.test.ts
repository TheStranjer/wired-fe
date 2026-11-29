/**
 * Tests the `matrix` capability (decision 5) over the shared MSW server:
 * present, absent, 404, a base URL that is not allowed or on another origin,
 * an old versions list, and the failures that all mean no Matrix.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { detectMatrix } from './matrix';
import versionsFixture from '../api/fixtures/matrix/versions.json';
import oldVersionsFixture from '../api/fixtures/matrix/versions_old.json';
import { server } from '../test/server';

const ORIGIN = 'https://wired.example';

/** Serves a well-known at {@link origin} naming {@link baseUrl}. */
function serveWellKnown(baseUrl: string, origin = ORIGIN): void {
  server.use(
    http.get(`${origin}/.well-known/matrix/client`, () =>
      HttpResponse.json({ 'm.homeserver': { base_url: baseUrl } }),
    ),
  );
}

/** Serves {@link body} as the versions of the homeserver at {@link base}. */
function serveVersions(body: Record<string, unknown>, base = ORIGIN): void {
  server.use(http.get(`${base}/_matrix/client/versions`, () => HttpResponse.json(body)));
}

describe(detectMatrix, () => {
  it('finds the homeserver the well-known names', async () => {
    serveWellKnown(ORIGIN);
    serveVersions(versionsFixture);

    await expect(detectMatrix(ORIGIN)).resolves.toStrictEqual({
      baseUrl: ORIGIN,
      versions: ['v1.1', 'v1.11', 'v1.12', 'v1.13', 'v1.14', 'v1.15'],
      unstableFeatures: { 'org.example.my_feature': true },
    });
  });

  it('drops a trailing slash and keeps a path of the base URL', async () => {
    serveWellKnown(`${ORIGIN}/synapse/`);
    serveVersions({ versions: ['v1.12.1'] }, `${ORIGIN}/synapse`);

    await expect(detectMatrix(ORIGIN)).resolves.toStrictEqual({
      baseUrl: `${ORIGIN}/synapse`,
      versions: ['v1.12.1'],
      unstableFeatures: {},
    });
  });

  it('accepts v2.0 as newer than v1.11', async () => {
    serveWellKnown(ORIGIN);
    serveVersions({ versions: ['v2.0'] });

    await expect(detectMatrix(ORIGIN)).resolves.toMatchObject({ versions: ['v2.0'] });
  });

  it('allows http for a local host', async () => {
    const local = 'http://localhost:4000';
    serveWellKnown(local, local);
    serveVersions(versionsFixture, local);

    await expect(detectMatrix(local)).resolves.toMatchObject({ baseUrl: local });
  });

  it('is null when the instance publishes nothing (404)', async () => {
    server.use(
      http.get(`${ORIGIN}/.well-known/matrix/client`, () =>
        HttpResponse.json({ error: 'Not Found' }, { status: 404 }),
      ),
    );

    await expect(detectMatrix(ORIGIN)).resolves.toBeNull();
  });

  it('is null when the well-known names no homeserver', async () => {
    server.use(
      http.get(`${ORIGIN}/.well-known/matrix/client`, () => HttpResponse.json({ other: 1 })),
    );

    await expect(detectMatrix(ORIGIN)).resolves.toBeNull();
  });

  it('is null for a base URL on another origin', async () => {
    serveWellKnown('https://matrix.elsewhere.example');

    await expect(detectMatrix(ORIGIN)).resolves.toBeNull();
  });

  it('is null for a base URL on the same host with another port', async () => {
    serveWellKnown(`${ORIGIN}:8448`);

    await expect(detectMatrix(ORIGIN)).resolves.toBeNull();
  });

  it('is null for http on a host that is not local', async () => {
    serveWellKnown('http://wired.example');

    await expect(detectMatrix(ORIGIN)).resolves.toBeNull();
  });

  it('is null for a base URL that is not a URL', async () => {
    serveWellKnown('not a url');

    await expect(detectMatrix(ORIGIN)).resolves.toBeNull();
  });

  it('is null when the homeserver lists nothing newer than v1.10', async () => {
    serveWellKnown(ORIGIN);
    serveVersions({ versions: ['r0.6.1', 'v1.1', 'v1.10', 'v0.99'] });

    await expect(detectMatrix(ORIGIN)).resolves.toBeNull();
  });

  it('is null for the old versions list of the spec example', async () => {
    serveWellKnown(ORIGIN);
    serveVersions(oldVersionsFixture);

    await expect(detectMatrix(ORIGIN)).resolves.toBeNull();
  });

  it('is null when the versions request fails', async () => {
    serveWellKnown(ORIGIN);
    server.use(
      http.get(`${ORIGIN}/_matrix/client/versions`, () =>
        HttpResponse.json({ error: 'Boom' }, { status: 500 }),
      ),
    );

    await expect(detectMatrix(ORIGIN)).resolves.toBeNull();
  });
});
