/**
 * Tests for the `scrobbles` capability (decision 5, decision 23): detection
 * turns it on for Wired, Pleroma and Akkoma and leaves it off for Mastodon, a
 * 404 or 501 from either endpoint drops it, and a profile cached before the
 * flag existed reads as lacking it.
 */
import { HttpResponse, http } from 'msw';
import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import { deriveCapabilities, hasFeature, withoutFeature } from './capabilities';
import { forgetIfUnsupported } from './forgetIfUnsupported';
import { type ProfileStorage, readCachedProfile } from './profileCache';
import { capabilitiesOn } from './testCapabilities';
import { type ScrobbleError, listScrobbles, postScrobble } from '../api/endpoints/scrobbles';
import type { ApiError } from '../api/errors';
import mastodonFixture from '../api/fixtures/scrobbles/mastodon.json';
import type { ApiSession } from '../api/session';
import type { Result } from '../lib/result';
import { nodeInfoNamed } from '../test/instanceDocs';
import { server } from '../test/server';

const ORIGIN = 'https://mastodon.example';

const SESSION: ApiSession = { origin: ORIGIN, token: 'secret' };

/** A storage whose `remove` is a spy; the rest is never called. */
function spyStorage(): { readonly store: ProfileStorage; readonly remove: () => void } {
  const remove = vi.fn();
  return { store: { get: vi.fn(), set: vi.fn(), remove }, remove };
}

/** The request's error a call answered, failing the test on anything else. */
function apiErrorOf(result: Result<unknown, ScrobbleError>): ApiError {
  if (result.ok || result.error.kind === 'localOnly') {
    expect.fail('expected the request to fail');
  }
  return result.error;
}

/** The two endpoint calls, each with its name. */
const CALLS = [
  ['post', async () => await postScrobble(SESSION, { title: 'Duvet' })],
  ['list', async () => await listScrobbles(SESSION, '1')],
] as const;

describe('scrobbles detection', () => {
  it.each([
    ['wired', true],
    ['pleroma', true],
    ['akkoma', true],
    ['mastodon', false],
  ] as const)('on %s is %s', (software, expected) => {
    const caps = deriveCapabilities({
      nodeInfo: nodeInfoNamed(software, []),
      v1: null,
      v2: null,
    });

    expect(hasFeature(caps, 'scrobbles')).toBe(expected);
  });
});

describe('scrobbles on an instance without the endpoints', () => {
  it.each(CALLS)('drops the flag when %s answers 404', async (_name, call) => {
    server.use(
      http.all(`${ORIGIN}/api/v1/pleroma/*`, () =>
        HttpResponse.json(mastodonFixture, { status: 404 }),
      ),
    );
    const { store, remove } = spyStorage();

    const error = apiErrorOf(await call());
    const caps = withoutFeature(capabilitiesOn('pleroma', ['scrobbles']), 'scrobbles');

    expect(forgetIfUnsupported(store, ORIGIN, error)).toBe(true);
    expect(remove).toHaveBeenCalledWith(ORIGIN);
    expect(hasFeature(caps, 'scrobbles')).toBe(false);
  });

  it.each([
    [501, true],
    [422, false],
  ])('treats a %i as unsupported: %s', (status, expected) => {
    const { store } = spyStorage();

    const error = { kind: 'http', status, message: 'No' } as const;

    expect(forgetIfUnsupported(store, ORIGIN, error)).toBe(expected);
  });
});

describe('scrobbles in the profile cache', () => {
  it('reads a profile cached before the flag existed as lacking it', () => {
    const capabilities = { ...capabilitiesOn('pleroma', []), features: ['settingsStore'] };
    const profile = { origin: ORIGIN, title: 'Lounge', capabilities };
    const raw = JSON.stringify({ detectedAt: 1, profile });
    const storage: ProfileStorage = {
      get: (key, schema) => (key === ORIGIN ? v.parse(schema, JSON.parse(raw)) : undefined),
      set: vi.fn(),
      remove: vi.fn(),
    };

    const read = readCachedProfile(storage, ORIGIN)?.capabilities;

    expect(read?.features).toStrictEqual(new Set(['settingsStore']));
  });
});
