/**
 * The profile limits each backend's instance documents publish, the defaults
 * for what they leave out, and their survival through the session cache.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { deriveCapabilities } from './capabilities';
import { type ProfileStorage, cacheProfile, readCachedProfile } from './profileCache';
import { DEFAULT_PROFILE_LIMITS, profileLimitsOf } from './profileLimits';
import { InstanceV1Schema } from '../api/schemas/instanceV1';
import { InstanceV2Schema } from '../api/schemas/instanceV2';
import { nodeInfoNamed } from '../test/instanceDocs';

const BASE = { title: 'x.example', version: '1' };

/** A {@link ProfileStorage} over a Map that keeps JSON, like the app's store. */
function memoryStorage(): ProfileStorage {
  const entries = new Map<string, string>();
  return {
    get: (key, schema) => v.parse(schema, JSON.parse(entries.get(key) ?? 'null')),
    set: (key, value) => {
      entries.set(key, JSON.stringify(value));
      return true;
    },
    remove: (key) => {
      entries.delete(key);
    },
  };
}

/** The capabilities a backend's documents derive to. */
function derive(backend: string, v1: object, v2: object) {
  return deriveCapabilities({
    nodeInfo: nodeInfoNamed(backend),
    v1: v.parse(InstanceV1Schema, { ...BASE, ...v1 }),
    v2: v.parse(InstanceV2Schema, { ...BASE, ...v2 }),
  });
}

describe(profileLimitsOf, () => {
  it('reads Mastodon’s configuration.accounts', () => {
    const accounts = { max_profile_fields: 6, max_note_length: 900, max_display_name_length: 40 };

    expect(profileLimitsOf(derive('mastodon', {}, { configuration: { accounts } }))).toStrictEqual({
      maxFields: 6,
      nameLength: 255,
      valueLength: 255,
      bioLength: 900,
      displayNameLength: 40,
    });
  });

  it.each(['pleroma', 'wired'])('reads %s’s fields_limits', (backend) => {
    const limits = { max_fields: 10, name_length: 512, value_length: 2048 };
    const v1 = { pleroma: { metadata: { fields_limits: limits } } };

    expect(profileLimitsOf(derive(backend, v1, {}))).toStrictEqual({
      ...DEFAULT_PROFILE_LIMITS,
      maxFields: 10,
      nameLength: 512,
      valueLength: 2048,
    });
  });

  it('answers the defaults for an instance that publishes none, or is unknown', () => {
    const silent = derive('mastodon', {}, { configuration: { accounts: {} } });

    expect(silent.profileLimits).toBeUndefined();
    expect(profileLimitsOf(silent)).toStrictEqual({
      maxFields: 4,
      nameLength: 255,
      valueLength: 255,
      bioLength: 500,
      displayNameLength: 30,
    });
    expect(profileLimitsOf(null)).toBe(DEFAULT_PROFILE_LIMITS);
  });

  it('keeps the limits through the session cache', () => {
    const storage = memoryStorage();
    const capabilities = derive(
      'mastodon',
      {},
      { configuration: { accounts: { max_profile_fields: 8 } } },
    );
    const origin = 'https://x.example';

    cacheProfile(storage, { origin, title: 'x', capabilities }, 1);

    expect(
      profileLimitsOf(readCachedProfile(storage, origin)?.capabilities ?? null).maxFields,
    ).toBe(8);
  });
});
