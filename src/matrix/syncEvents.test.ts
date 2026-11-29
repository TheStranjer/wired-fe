/**
 * Tests for the sync listener API: a listener gets the raw sections of every
 * response (not the rooms), can unsubscribe, and one that throws neither stops
 * the others nor the publisher.
 */
import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import { onSync, publishSync } from './syncEvents';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';

const RESPONSE = v.parse(SyncResponseSchema, {
  next_batch: 's9',
  to_device: {
    events: [{ type: 'm.room.encrypted', sender: '@a:x', content: { algorithm: 'a' } }],
  },
  device_lists: { changed: ['@bob:x'], left: ['@eve:x'] },
  device_one_time_keys_count: { signed_curve25519: 50 },
  device_unused_fallback_key_types: ['signed_curve25519'],
  account_data: { events: [{ type: 'm.direct', content: { '@bob:x': ['!r:x'] } }] },
});

describe(onSync, () => {
  it('hands a listener the sections of a response', () => {
    const listener = vi.fn();
    const off = onSync(listener);

    publishSync('acct', RESPONSE);
    off();

    expect(listener).toHaveBeenCalledExactlyOnceWith({
      accountKey: 'acct',
      nextBatch: 's9',
      toDevice: RESPONSE.to_device.events,
      deviceLists: { changed: ['@bob:x'], left: ['@eve:x'] },
      oneTimeKeysCount: { signed_curve25519: 50 },
      unusedFallbackKeyTypes: ['signed_curve25519'],
      accountData: RESPONSE.account_data.events,
    });
  });

  it('stops calling a listener that unsubscribed', () => {
    const listener = vi.fn();
    onSync(listener)();

    publishSync('acct', RESPONSE);

    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps a listener subscribed twice apart: each subscription ends on its own', () => {
    const listener = vi.fn();
    const first = onSync(listener);
    const off = onSync(listener);

    first();
    publishSync('acct', RESPONSE);
    off();

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('skips a listener that throws and still calls the others', () => {
    const after = vi.fn();
    const offBroken = onSync(() => {
      throw new Error('broken');
    });
    const offAfter = onSync(after);

    expect(() => {
      publishSync('acct', RESPONSE);
    }).not.toThrow();

    offBroken();
    offAfter();

    expect(after).toHaveBeenCalledTimes(1);
  });
});
