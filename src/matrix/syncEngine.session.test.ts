/**
 * Tests the sync loop with its real calls over MSW: the filter is uploaded
 * through the account's bound session (so with its token), remembered in the
 * tab's session storage, and `/sync` follows with that filter id.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';
import { beforeEach, describe, expect, it } from 'vitest';

import { type MatrixSession, matrixSessionFor } from './session';
import { startSync } from './syncEngine';
import empty from '../api/fixtures/matrix/sync_empty.json';
import type { AppAction } from '../state/reducer';
import type { RefreshDeps } from '../state/refreshSession';
import { createSessionStore } from '../storage/store';
import { matrixSetup } from '../test/matrixSession';
import { ORIGIN } from '../test/refreshHarness';
import { server } from '../test/server';

/** What the homeserver saw: the filter upload's and the sync's bearer token, and the sync's query. */
type Seen = { upload: string | null; sync: string; syncAuth: string | null };

/** Serves the filter upload (id `f9`) and `/sync`, and returns what they were asked. */
function serve(): Seen {
  const seen: Seen = { upload: null, sync: '', syncAuth: null };
  server.use(
    http.post(`${ORIGIN}/_matrix/client/v3/user/:userId/filter`, ({ request }) => {
      seen.upload = request.headers.get('Authorization');
      return HttpResponse.json({ filter_id: 'f9' });
    }),
    http.get(`${ORIGIN}/_matrix/client/v3/sync`, ({ request }) => {
      seen.sync = new URL(request.url).search;
      seen.syncAuth = request.headers.get('Authorization');
      return HttpResponse.json(empty);
    }),
  );
  return seen;
}

/** The session of the account {@link key}; the test cannot go on without one. */
function sessionOf(deps: RefreshDeps, key: string): MatrixSession {
  const session = matrixSessionFor(deps, key);
  if (session === null) {
    throw new Error('no session');
  }
  return session;
}

/** The tab's session store the filter id is kept in. */
const STORE = createSessionStore('matrix');

describe(startSync, () => {
  beforeEach(() => {
    STORE.remove('filter:@lain:wired.example');
  });

  it('uploads the filter as the account, remembers it, and syncs with its id', async () => {
    const { deps, key } = matrixSetup();
    const seen = serve();
    const session = sessionOf(deps, key);

    const first = await new Promise<AppAction>((resolve) => {
      const stop = startSync(session, (action) => {
        stop();
        resolve(action);
      });
    });

    expect(first).toMatchObject({ type: 'matrixSynced', accountKey: key });
    expect(seen.upload).toBe('Bearer token-1');
    expect(seen.sync).toBe('?timeout=0&filter=f9');
    expect(seen.syncAuth).toBe('Bearer token-1');
    expect(STORE.get('filter:@lain:wired.example', v.string())).toBe('f9');
  });
});
