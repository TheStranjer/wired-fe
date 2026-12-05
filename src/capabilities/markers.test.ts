/**
 * Tests for the marker capabilities (decisions 5 and 22): Wired and Mastodon
 * keep both timelines' markers, Pleroma and Akkoma only notifications; a
 * profile cached before the flags existed parses and lacks them; and a 404 or
 * 501 from the markers endpoint drops them.
 */
import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import { deriveCapabilities, hasFeature } from './capabilities';
import { forgetMarkersIfUnsupported } from './forgetIfUnsupported';
import { type ProfileStorage, readCachedProfile } from './profileCache';
import { capabilitiesOn } from './testCapabilities';
import type { ApiError } from '../api/errors';
import { nodeInfoNamed } from '../test/instanceDocs';

const ORIGIN = 'https://wired.example';

/** A storage holding {@link entry} for every key, with a spy for `remove`. */
function storageOf(entry: unknown): {
  readonly store: ProfileStorage;
  readonly remove: ReturnType<typeof vi.fn>;
} {
  const remove = vi.fn();
  const store: ProfileStorage = {
    get: (_key, schema) => {
      const parsed = v.safeParse(schema, entry);
      return parsed.success ? parsed.output : undefined;
    },
    set: vi.fn(),
    remove,
  };
  return { store, remove };
}

/** A Wired profile with both marker flags and one other. */
const PROFILE = {
  origin: ORIGIN,
  title: 'The Wired',
  capabilities: capabilitiesOn('wired', ['editing', 'homeMarker', 'notificationsMarker']),
};

describe('marker detection', () => {
  it.each([
    ['wired', true, true],
    ['mastodon', true, true],
    ['pleroma', false, true],
    ['akkoma', false, true],
    ['misskey', false, false],
  ])('on %s: home %s, notifications %s', (software, home, notifications) => {
    const caps = deriveCapabilities({ nodeInfo: nodeInfoNamed(software), v1: null, v2: null });

    expect(hasFeature(caps, 'homeMarker')).toBe(home);
    expect(hasFeature(caps, 'notificationsMarker')).toBe(notifications);
  });
});

describe('marker flags in the profile cache', () => {
  it('reads a profile cached before them as lacking them', () => {
    const capabilities = { ...PROFILE.capabilities, features: ['editing', 'settingsStore'] };
    const { store } = storageOf({ detectedAt: 1, profile: { ...PROFILE, capabilities } });

    const read = readCachedProfile(store, ORIGIN);

    expect(read?.capabilities.features).toStrictEqual(new Set(['editing', 'settingsStore']));
  });
});

describe(forgetMarkersIfUnsupported, () => {
  it.each([404, 501])('drops both flags and the cached profile on %d', (status) => {
    const { store, remove } = storageOf(null);

    const caps = forgetMarkersIfUnsupported(store, PROFILE, {
      kind: 'http',
      status,
      message: 'Not Found',
    });

    expect(caps.features).toStrictEqual(new Set(['editing']));
    expect(remove).toHaveBeenCalledWith(ORIGIN);
  });

  it.each<ApiError>([
    { kind: 'http', status: 409, message: 'Conflict' },
    { kind: 'network', message: 'down' },
  ])('keeps everything on $kind', (error) => {
    const { store, remove } = storageOf(null);

    expect(forgetMarkersIfUnsupported(store, PROFILE, error)).toBe(PROFILE.capabilities);
    expect(remove).not.toHaveBeenCalled();
  });
});
