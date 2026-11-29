/**
 * Tests the Matrix discovery reads against the spec examples
 * (fixtures/matrix/wellknown_client.json, versions.json, versions_old.json):
 * the homeserver base URL, the versions with their unstable features, and the
 * failures of each.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { fetchMatrixBaseUrl, fetchMatrixVersions } from './discovery';
import { server } from '../../test/server';
import versionsFixture from '../fixtures/matrix/versions.json';
import oldVersionsFixture from '../fixtures/matrix/versions_old.json';
import wellKnownFixture from '../fixtures/matrix/wellknown_client.json';

const ORIGIN = 'https://wired.example';

const WELL_KNOWN = `${ORIGIN}/.well-known/matrix/client`;

const VERSIONS = 'https://matrix.example.com/_matrix/client/versions';

describe(fetchMatrixBaseUrl, () => {
  it('reads m.homeserver.base_url of the spec example', async () => {
    server.use(http.get(WELL_KNOWN, () => HttpResponse.json(wellKnownFixture)));

    await expect(fetchMatrixBaseUrl(ORIGIN)).resolves.toStrictEqual({
      ok: true,
      value: 'https://matrix.example.com',
    });
  });

  it('fails with the http error of a 404', async () => {
    server.use(http.get(WELL_KNOWN, () => HttpResponse.json({ error: 'No' }, { status: 404 })));

    await expect(fetchMatrixBaseUrl(ORIGIN)).resolves.toMatchObject({
      ok: false,
      error: { kind: 'http', status: 404 },
    });
  });

  it('fails with a parse error when m.homeserver is missing', async () => {
    server.use(http.get(WELL_KNOWN, () => HttpResponse.json({ 'm.identity_server': {} })));

    await expect(fetchMatrixBaseUrl(ORIGIN)).resolves.toMatchObject({
      ok: false,
      error: { kind: 'parse' },
    });
  });
});

describe(fetchMatrixVersions, () => {
  it('maps the versions and unstable features, sending no token', async () => {
    let authorization: string | null = 'unset';
    server.use(
      http.get(VERSIONS, ({ request }) => {
        authorization = request.headers.get('Authorization');
        return HttpResponse.json(versionsFixture);
      }),
    );

    const result = await fetchMatrixVersions('https://matrix.example.com');

    expect(result).toStrictEqual({
      ok: true,
      value: {
        versions: ['v1.1', 'v1.11', 'v1.12', 'v1.13', 'v1.14', 'v1.15'],
        unstableFeatures: { 'org.example.my_feature': true },
      },
    });
    expect(authorization).toBeNull();
  });

  it('reads the older list of the spec example as it is', async () => {
    server.use(http.get(VERSIONS, () => HttpResponse.json(oldVersionsFixture)));

    await expect(fetchMatrixVersions('https://matrix.example.com')).resolves.toMatchObject({
      ok: true,
      value: { versions: ['r0.0.1', 'v1.1'] },
    });
  });

  it('takes no unstable features for an answer without them', async () => {
    server.use(http.get(VERSIONS, () => HttpResponse.json({ versions: ['v1.11'] })));

    await expect(
      fetchMatrixVersions('https://matrix.example.com', new AbortController().signal),
    ).resolves.toStrictEqual({
      ok: true,
      value: { versions: ['v1.11'], unstableFeatures: {} },
    });
  });

  it('fails with a parse error when versions is missing', async () => {
    server.use(http.get(VERSIONS, () => HttpResponse.json({})));

    await expect(fetchMatrixVersions('https://matrix.example.com')).resolves.toMatchObject({
      ok: false,
      error: { kind: 'parse' },
    });
  });
});
