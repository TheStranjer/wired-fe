/**
 * Tests for where the default timeline is kept: the shared store where the
 * server has a settings store, local where it has none or says it is
 * unsupported, and every other failure handed back.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';
import { describe, expect, it } from 'vitest';

import {
  type DefaultDeps,
  readDefaultTimeline,
  writeDefaultTimeline,
} from './defaultTimelineStore';
import { readLocalDefault } from './localDefaultTimeline';
import { err, ok } from '../lib/result';
import { accountOn } from '../test/backendSessions';
import { fakeCommandContext } from '../test/commandContext';
import { server } from '../test/server';

const LAIN = accountOn('https://wired.example', 'lain');

const URL = `${LAIN.origin}/api/v1/pleroma/settings/wired`;

/** Fresh local storage, and whether the server has a settings store. */
function depsWith(hasSettingsStore: boolean): DefaultDeps {
  return { store: fakeCommandContext().stores.settings, hasSettingsStore };
}

/** Answers GET and PATCH on the shared store with {@link status} and {@link body}. */
function serve(status: number, body: JsonBodyType): void {
  const answer = (): Response => HttpResponse.json(body, { status });
  server.use(http.get(URL, answer), http.patch(URL, answer));
}

describe('the default timeline with a settings store', () => {
  it('is read from and saved to the shared store, not locally', async () => {
    serve(200, { default_timeline: 'federated' });
    const deps = depsWith(true);

    await expect(readDefaultTimeline(LAIN, deps)).resolves.toStrictEqual(ok('federated'));
    await expect(writeDefaultTimeline(LAIN, 'federated', deps)).resolves.toStrictEqual(ok(null));

    expect(readLocalDefault(deps.store, LAIN.key)).toBeNull();
  });

  it('falls back to local where the store is unsupported', async () => {
    serve(404, { error: 'Not found' });
    const deps = depsWith(true);

    await expect(writeDefaultTimeline(LAIN, 'local', deps)).resolves.toStrictEqual(ok(null));

    await expect(readDefaultTimeline(LAIN, deps)).resolves.toStrictEqual(ok('local'));
  });

  it('hands back any other failure, saving nothing locally', async () => {
    serve(403, { error: 'Insufficient permissions' });
    const deps = depsWith(true);
    const refused = err({ kind: 'forbidden' });

    await expect(readDefaultTimeline(LAIN, deps)).resolves.toStrictEqual(refused);
    await expect(writeDefaultTimeline(LAIN, 'local', deps)).resolves.toStrictEqual(refused);

    expect(readLocalDefault(deps.store, LAIN.key)).toBeNull();
  });
});

describe('the default timeline without a settings store', () => {
  it('is saved locally and read back, with no request', async () => {
    const deps = depsWith(false);

    await expect(readDefaultTimeline(LAIN, deps)).resolves.toStrictEqual(ok(null));
    await expect(writeDefaultTimeline(LAIN, 'trending', deps)).resolves.toStrictEqual(ok(null));

    await expect(readDefaultTimeline(LAIN, deps)).resolves.toStrictEqual(ok('trending'));
  });
});
