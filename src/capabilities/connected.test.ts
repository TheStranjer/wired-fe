/**
 * Tests for the Connected capabilities (decision 5, decision 28):
 * `connectedTimeline`, `trends` and `connectedSettings` each come from their
 * own feature string, only on the Pleroma dialect, are absent from a profile
 * cached before they existed, and are refused with a sentence each.
 */
import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import {
  type Capabilities,
  type FeatureFlag,
  deriveCapabilities,
  hasFeature,
} from './capabilities';
import { advertisedFlags } from './featureFlags';
import { type ProfileStorage, readCachedProfile } from './profileCache';
import { requireFeature } from './requireFeature';
import { capabilitiesOn } from './testCapabilities';
import { nodeInfoNamed, v1Doc } from '../test/instanceDocs';

const ORIGIN = 'https://mastodon.test';

/** The three flags of the Connected feature. */
const CONNECTED_FLAGS: readonly FeatureFlag[] = [
  'connectedTimeline',
  'trends',
  'connectedSettings',
];

/** The strings a Wired instance advertises while its Connected mode is on. */
const ALL_STRINGS: readonly string[] = [
  'wired:connected_timeline',
  'wired:trends',
  'wired:connected_settings',
];

/** The Connected flags among those of {@link capabilities}. */
function connectedOf(capabilities: Capabilities): readonly FeatureFlag[] {
  return CONNECTED_FLAGS.filter((flag) => hasFeature(capabilities, flag));
}

/** The Connected flags of {@link software} advertising {@link features} in NodeInfo. */
function flagsOf(software: string, features: readonly string[]): readonly FeatureFlag[] {
  const nodeInfo = nodeInfoNamed(software, features);
  return connectedOf(deriveCapabilities({ nodeInfo, v1: null, v2: null }));
}

describe('Connected detection', () => {
  it('gives Wired all three flags from NodeInfo', () => {
    expect(flagsOf('wired', ALL_STRINGS)).toStrictEqual(CONNECTED_FLAGS);
  });

  it('gives Wired all three flags from the v1 document alone', () => {
    const caps = deriveCapabilities({
      nodeInfo: nodeInfoNamed('wired', []),
      v1: v1Doc({ features: [...ALL_STRINGS] }),
      v2: null,
    });

    expect(connectedOf(caps)).toStrictEqual(CONNECTED_FLAGS);
  });

  it.each([
    ['wired:connected_settings', 'connectedSettings'],
    ['wired:trends', 'trends'],
  ] as const)('turns %s alone into %s only', (feature, flag) => {
    expect(flagsOf('wired', [feature])).toStrictEqual([flag]);
  });

  it.each([
    ['mastodon', ALL_STRINGS],
    ['pleroma', []],
  ] as const)('gives %s none of them from %j', (software, features) => {
    expect(flagsOf(software, features)).toStrictEqual([]);
  });
});

describe(advertisedFlags, () => {
  it('answers in table order and ignores unknown strings', () => {
    const advertised = new Set([
      'wired:trends',
      'wired:peer_crawl',
      'wired:connected_timeline',
      'editing',
    ]);

    expect(advertisedFlags(advertised)).toStrictEqual(['editing', 'connectedTimeline', 'trends']);
  });
});

describe('Connected flags in the profile cache', () => {
  it('reads a profile cached before the flags existed as lacking them', () => {
    const capabilities = { ...capabilitiesOn('wired', []), features: ['settingsStore'] };
    const profile = { origin: ORIGIN, title: 'Lounge', capabilities };
    const raw = JSON.stringify({ detectedAt: 1, profile });
    const storage: ProfileStorage = {
      get: (_key, schema) => v.parse(schema, JSON.parse(raw)),
      set: vi.fn(),
      remove: vi.fn(),
    };

    const read = readCachedProfile(storage, ORIGIN)?.capabilities;

    expect(read === undefined ? undefined : hasFeature(read, 'connectedTimeline')).toBe(false);
  });
});

describe('Connected refusals', () => {
  it.each([
    ['connectedTimeline', 'has no Connected timeline'],
    ['trends', "can't show trending posts"],
    ['connectedSettings', 'has no Connected settings'],
  ] as const)('refuses %s with its sentence', (flag, sentence) => {
    const capabilities = capabilitiesOn('mastodon', []);
    const context: Parameters<typeof requireFeature>[0] = {
      state: {
        accounts: [{ key: 'alice', origin: ORIGIN, handle: 'alice@mastodon.test' }],
        profiles: new Map([[ORIGIN, { capabilities }]]),
      },
    };

    const result = requireFeature(context, 'alice', flag);

    expect(result).toStrictEqual({
      ok: false,
      error: `@alice@mastodon.test's server (Mastodon) ${sentence}`,
    });
  });
});
