/**
 * Tests for the due check (decision 5): an entry cached without `detectedAt`
 * parses and is due; a young one is left alone; a due one is detected and
 * cached; a failure keeps what is stored; one origin is asked once at a time.
 */
import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import type { Detect, InstanceProfile } from './detect';
import {
  type ProfileStorage,
  cacheProfile,
  readCachedProfile,
  readDetectedAt,
} from './profileCache';
import { REDETECT_AFTER_MS, createRedetect } from './redetect';
import { capabilitiesOn } from './testCapabilities';
import { err, ok } from '../lib/result';

const ORIGIN = 'https://wired.example';

const OLD: InstanceProfile = {
  origin: ORIGIN,
  title: 'Old',
  capabilities: capabilitiesOn('wired', []),
};

const NEW: InstanceProfile = {
  origin: ORIGIN,
  title: 'New',
  capabilities: capabilitiesOn('wired', ['quotePosting']),
};

/** The moment the cached profile was detected. */
const THEN = 1_000_000;

/** An in-memory {@link ProfileStorage} that validates on read, like the app's store. */
function emptyStorage(): ProfileStorage {
  const entries = new Map<string, string>();
  return {
    get: (key, schema) => {
      const parsed = v.safeParse(schema, JSON.parse(entries.get(key) ?? 'null'));
      return parsed.success ? parsed.output : undefined;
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

/** A store holding {@link OLD}, detected at {@link THEN}. */
function cached(): ProfileStorage {
  const storage = emptyStorage();
  cacheProfile(storage, OLD, THEN);
  return storage;
}

describe(readDetectedAt, () => {
  it('reads an entry cached without the moment as detected at 0, not as corrupt', () => {
    const storage = emptyStorage();
    storage.set(ORIGIN, {
      profile: { ...OLD, capabilities: { ...OLD.capabilities, features: [] } },
    });

    expect(readCachedProfile(storage, ORIGIN)).toStrictEqual(OLD);
    expect(readDetectedAt(storage, ORIGIN)).toBe(0);
  });

  it('answers the stored moment, and 0 for an origin nothing is cached for', () => {
    const storage = cached();

    expect(readDetectedAt(storage, ORIGIN)).toBe(THEN);
    expect(readDetectedAt(storage, 'https://other.example')).toBe(0);
  });
});

describe(createRedetect, () => {
  it('leaves a profile younger than a day alone', async () => {
    const detect = vi.fn<Detect>();
    const now = (): number => THEN + REDETECT_AFTER_MS - 1;

    const answer = await createRedetect({ storage: cached(), detect, now })(ORIGIN);

    expect(answer).toBeNull();
    expect(detect).not.toHaveBeenCalled();
  });

  it('detects a day-old profile again and caches the answer with its moment', async () => {
    const storage = cached();
    const detect = vi.fn<Detect>().mockResolvedValue(ok(NEW));
    const now = (): number => THEN + REDETECT_AFTER_MS;

    const answer = await createRedetect({ storage, detect, now })(ORIGIN);

    expect(answer).toStrictEqual(NEW);
    expect(readCachedProfile(storage, ORIGIN)).toStrictEqual(NEW);
    expect(readDetectedAt(storage, ORIGIN)).toBe(THEN + REDETECT_AFTER_MS);
  });

  it('keeps what is stored when the detection fails, and asks again next time', async () => {
    const storage = cached();
    const detect = vi
      .fn<Detect>()
      .mockResolvedValueOnce(err({ kind: 'network', message: 'down' }))
      .mockResolvedValueOnce(ok(NEW));
    const redetect = createRedetect({ storage, detect, now: () => THEN + REDETECT_AFTER_MS });

    await expect(redetect(ORIGIN)).resolves.toBeNull();
    expect(readCachedProfile(storage, ORIGIN)).toStrictEqual(OLD);
    expect(readDetectedAt(storage, ORIGIN)).toBe(THEN);
    await expect(redetect(ORIGIN)).resolves.toStrictEqual(NEW);
  });

  it('does not ask an origin again while it is being asked', async () => {
    const detect = vi.fn<Detect>().mockResolvedValue(ok(NEW));
    const redetect = createRedetect({ storage: cached(), detect, now: () => THEN * 100 });

    const answers = await Promise.all([redetect(ORIGIN), redetect(ORIGIN)]);

    expect(answers).toStrictEqual([NEW, null]);
    expect(detect).toHaveBeenCalledTimes(1);
  });
});
