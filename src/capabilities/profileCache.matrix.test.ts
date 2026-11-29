/**
 * Tests that the `matrix` capability is cached with the rest of the profile
 * (decision 5): it round-trips, and a profile cached without the field reads
 * as null rather than as a miss.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { type ProfileStorage, cacheProfile, readCachedProfile } from './profileCache';
import { capabilitiesOn } from './testCapabilities';

const ORIGIN = 'https://wired.example';

/** A {@link ProfileStorage} over raw JSON in {@link entries}, validating on read like the app's store. */
function storeOver(entries: Map<string, string>): ProfileStorage {
  return {
    get: (key, schema) => {
      const raw = entries.get(key);
      const parsed = raw === undefined ? undefined : v.safeParse(schema, JSON.parse(raw));
      return parsed?.success === true ? parsed.output : undefined;
    },
    set: (key, value) => {
      entries.set(key, JSON.stringify(value));
      return true;
    },
    remove: (key) => {
      entries.delete(key);
    },
  };
}

describe('profile cache matrix', () => {
  it('round-trips the matrix capability', () => {
    const storage = storeOver(new Map());
    const matrix = {
      baseUrl: ORIGIN,
      versions: ['v1.11'],
      unstableFeatures: { 'org.example.my_feature': true },
    };
    const capabilities = { ...capabilitiesOn('wired', []), matrix };

    cacheProfile(storage, { origin: ORIGIN, title: 'Wired', capabilities }, 1);

    expect(readCachedProfile(storage, ORIGIN)?.capabilities.matrix).toStrictEqual(matrix);
  });

  it('round-trips no matrix as null', () => {
    const storage = storeOver(new Map());

    cacheProfile(
      storage,
      { origin: ORIGIN, title: 'Wired', capabilities: capabilitiesOn('wired', []) },
      1,
    );

    expect(readCachedProfile(storage, ORIGIN)?.capabilities.matrix).toBeNull();
  });

  it('reads a profile cached before the field existed as null, not as a miss', () => {
    const entries = new Map<string, string>();
    const storage = storeOver(entries);
    cacheProfile(
      storage,
      { origin: ORIGIN, title: 'Wired', capabilities: capabilitiesOn('wired', []) },
      1,
    );
    const stored = JSON.parse(entries.get(ORIGIN) ?? '') as {
      profile: { capabilities: Record<string, unknown> };
    };
    delete stored.profile.capabilities['matrix'];
    entries.set(ORIGIN, JSON.stringify(stored));

    const read = readCachedProfile(storage, ORIGIN);

    expect(read?.title).toBe('Wired');
    expect(read?.capabilities.matrix).toBeNull();
  });

  it('misses for an entry whose matrix capability is malformed', () => {
    const entries = new Map<string, string>();
    const storage = storeOver(entries);
    cacheProfile(
      storage,
      { origin: ORIGIN, title: 'Wired', capabilities: capabilitiesOn('wired', []) },
      1,
    );
    const stored = JSON.parse(entries.get(ORIGIN) ?? '') as {
      profile: { capabilities: Record<string, unknown> };
    };
    stored.profile.capabilities['matrix'] = { baseUrl: 5 };
    entries.set(ORIGIN, JSON.stringify(stored));

    expect(readCachedProfile(storage, ORIGIN)).toBeUndefined();
  });
});
