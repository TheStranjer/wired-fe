/**
 * Shared scaffolding of the Matrix session tests (src/matrix): lain from the refresh harness
 * (src/test/refreshHarness) given a Matrix identity and a detected `matrix`
 * capability on her instance, and a `whoami` that only the token {@link GOOD}
 * is allowed to read, answering `M_UNKNOWN_TOKEN` to any other.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';

import { ORIGIN, type Setup, setup } from './refreshHarness';
import { server } from './server';
import type { MatrixRequest } from '../api/matrix/request';

/** The one token the homeserver accepts. */
export const GOOD = 'token-2';

/** Lain's Matrix identity. */
export const IDENTITY = { userId: '@lain:wired.example', deviceId: 'ABCDEFGHIJ' };

/** The `whoami` call every test makes through a session. */
export const WHOAMI: MatrixRequest<{ user_id: string }> = {
  method: 'GET',
  path: '/v3/account/whoami',
  schema: v.object({ user_id: v.string() }),
};

/** An instance profile whose Matrix capability sits at its own origin. */
export const MATRIX_PROFILE = {
  origin: ORIGIN,
  title: 'wired.example',
  capabilities: {
    backend: 'wired',
    maxCharacters: 500,
    maxMediaAttachments: 4,
    pollLimits: {
      maxOptions: 4,
      maxCharactersPerOption: 50,
      minExpiration: 300,
      maxExpiration: 2629746,
    },
    features: new Set<never>(),
    anonymousReads: {
      posts: { local: null, remote: null },
      profiles: { local: null, remote: null },
      tags: { local: null, remote: null },
    },
    matrix: { baseUrl: ORIGIN, versions: ['v1.11'], unstableFeatures: {} },
  },
} as const;

/** Lain with a Matrix identity stored; the capability is detected only when {@link detected} says so. */
export function matrixSetup(detected = true): Setup {
  const made = setup();
  const account = made.accounts.add({
    origin: ORIGIN,
    accountId: '1',
    handle: 'lain@wired.example',
    token: 'token-1',
    refreshToken: 'refresh-1',
    expiresAt: null,
    matrix: IDENTITY,
  });
  made.deps.dispatch({ type: 'accounts', accounts: made.accounts.list(), activeKey: account.key });
  if (detected) {
    made.deps.dispatch({ type: 'profile', profile: MATRIX_PROFILE });
  }
  return made;
}

/** Serve `whoami`: 200 for {@link GOOD}, `M_UNKNOWN_TOKEN` for any other token. */
export function serveWhoami(): void {
  server.use(
    http.get(`${ORIGIN}/_matrix/client/v3/account/whoami`, ({ request }) =>
      request.headers.get('Authorization') === `Bearer ${GOOD}`
        ? HttpResponse.json({ user_id: IDENTITY.userId })
        : HttpResponse.json(
            { errcode: 'M_UNKNOWN_TOKEN', error: 'Expired', soft_logout: true },
            { status: 401 },
          ),
    ),
  );
}
