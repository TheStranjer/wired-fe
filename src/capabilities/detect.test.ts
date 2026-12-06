/**
 * Tests for instance detection (decision 5) against a fake instance: the
 * three documents go out at once and unauthenticated; a Wired instance yields
 * its NodeInfo features and the v1 `max_toot_chars` and title; a Mastodon one
 * takes title and limits from v2 and the flags of a Mastodon; an unreadable
 * NodeInfo fails the detection; failing documents leave the defaults behind,
 * titled by the NodeInfo `nodeName` or, failing that, by the hostname.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import type { Backend } from './backend';
import type { Capabilities, FeatureFlag } from './capabilities';
import { type InstanceProfile, detectInstance } from './detect';
import { capabilitiesOn } from './testCapabilities';
import { err, ok } from '../lib/result';
import {
  DISCOVERY_PATH,
  ORIGIN,
  TITLE,
  V1_PATH,
  V2_PATH,
  serve,
  serveNodeInfo,
  serveTitles,
} from '../test/fakeInstance';
import { server } from '../test/server';

/** The feature strings a Wired instance advertises in its NodeInfo metadata. */
const WIRED_FEATURES: readonly string[] = [
  'pleroma_emoji_reactions',
  'quote_posting',
  'editing',
  'pleroma_explicit_addressing',
];

/** The flags {@link WIRED_FEATURES} turns on, then those every Wired has whatever it advertises. */
const WIRED_FLAGS: readonly FeatureFlag[] = [
  'emojiReactions',
  'quotePosting',
  'editing',
  'explicitAddressing',
  'localOnlyPosts',
  'passwordResetApi',
  'settingsStore',
  'scrobbles',
  'notificationsMarker',
  'homeMarker',
  'unreadCount',
  'filtersV1',
];

/** The flags every Mastodon has, whatever its API version. */
const MASTODON_FLAGS: readonly FeatureFlag[] = [
  'editing',
  'homeMarker',
  'notificationsMarker',
  'filtersV1',
  'unreadCount',
];

/** The capabilities of a {@link backend} that advertises {@link flags} and no limits. */
function capsWith(
  backend: Backend,
  flags: readonly FeatureFlag[],
  extra: Partial<Capabilities> = {},
): Capabilities {
  return {
    ...capabilitiesOn(backend, flags),
    ...extra,
  };
}

/** The profile the detection is expected to answer for {@link ORIGIN}. */
function profile(title: string, capabilities: Capabilities): InstanceProfile {
  return { origin: ORIGIN, title, capabilities };
}

/**
 * The gate of the concurrency test: {@link arrive} settles once {@link expected}
 * requests have arrived, so a detection that waited for one answer before
 * sending the next would never be answered at all.
 */
function arrivalGate(expected: number): {
  readonly arrive: () => Promise<void>;
  readonly arrived: () => number;
} {
  const allArrived = Promise.withResolvers<undefined>();
  let count = 0;
  return {
    arrive: async () => {
      count += 1;
      if (count === expected) {
        allArrived.resolve(undefined);
      }
      await allArrived.promise;
    },
    arrived: () => count,
  };
}

describe(detectInstance, () => {
  it('detects a Wired instance from its features and the v1 document', async () => {
    serveNodeInfo('Wired', { features: WIRED_FEATURES });
    serve(V1_PATH, {
      title: TITLE,
      version: '2.7.2',
      max_toot_chars: 1_000,
      pleroma: { metadata: { post_formats: ['text/plain', 'text/markdown'] } },
    });
    serve(V2_PATH, { error: 'Not Found' }, { status: 404 });

    const result = await detectInstance(ORIGIN);

    expect(result).toStrictEqual(
      ok(profile(TITLE, capsWith('wired', [...WIRED_FLAGS, 'markdown'], { maxCharacters: 1_000 }))),
    );
  });

  it('detects a Mastodon instance by its v2 title, editing and, at API version 12, quotes', async () => {
    serveNodeInfo('Mastodon', { nodeName: 'ignored.example' });
    serve(V1_PATH, {
      title: 'Old Lounge',
      version: '4.3.0',
      configuration: { statuses: { max_characters: 500 } },
    });
    serve(V2_PATH, {
      title: 'New Lounge',
      version: '4.3.0',
      api_versions: { mastodon: 12 },
      configuration: { statuses: { max_characters: 5_000, max_media_attachments: 6 } },
    });

    const result = await detectInstance(ORIGIN);

    expect(result).toStrictEqual(
      ok(
        profile(
          'New Lounge',
          capsWith('mastodon', [...MASTODON_FLAGS, 'quotePosting'], {
            maxCharacters: 5_000,
            maxMediaAttachments: 6,
          }),
        ),
      ),
    );
  });

  it('sends the three requests at the same time, unauthenticated', async () => {
    const gate = arrivalGate(3);
    const hold = gate.arrive;
    serveNodeInfo('Wired', { features: WIRED_FEATURES }, { hold });
    serve(V1_PATH, { title: TITLE, version: '2.7.2' }, { hold });
    serve(V2_PATH, { error: 'Not Found' }, { status: 404, hold });

    const result = await detectInstance(ORIGIN);

    expect(gate.arrived()).toBe(3);
    expect(result).toStrictEqual(ok(profile(TITLE, capsWith('wired', WIRED_FLAGS))));
  });

  it('cancels the detection with an aborted signal', async () => {
    serveNodeInfo('Wired');
    serveTitles();
    const controller = new AbortController();
    controller.abort();

    const result = await detectInstance(ORIGIN, controller.signal);

    expect(result).toStrictEqual(err({ kind: 'aborted' }));
  });

  it('fails with the NodeInfo error when the instance has none', async () => {
    serveTitles();
    server.use(
      http.get(`${ORIGIN}${DISCOVERY_PATH}`, () => {
        return HttpResponse.json({ error: 'Not Found' }, { status: 404 });
      }),
    );

    const result = await detectInstance(ORIGIN);

    expect(result).toStrictEqual(err({ kind: 'http', status: 404, message: 'Not Found' }));
  });

  it('keeps the defaults and the NodeInfo name when both documents fail', async () => {
    serveNodeInfo('Wired', { nodeName: TITLE });
    serve(V1_PATH, { error: 'Boom' }, { status: 500 });
    serve(V2_PATH, { error: 'Not Found' }, { status: 404 });

    const result = await detectInstance(ORIGIN);

    const flags = WIRED_FLAGS.slice(4);

    expect(result).toStrictEqual(ok(profile(TITLE, capsWith('wired', flags))));
  });

  it('names the instance by its hostname when nothing carries a title', async () => {
    serveNodeInfo('Mastodon');
    serve(V1_PATH, { error: 'Boom' }, { status: 500 });
    serve(V2_PATH, { error: 'Boom' }, { status: 500 });

    const result = await detectInstance(ORIGIN);

    expect(result).toStrictEqual(
      ok(profile('wired.example', capsWith('mastodon', MASTODON_FLAGS))),
    );
  });
});
