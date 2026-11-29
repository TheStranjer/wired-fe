/**
 * Tests for the presence the sync loop sends (WFE-378): every request,
 * the initial one included, carries the `set_presence` the `presence` dependency
 * answers at that moment, and a loop without one sends none.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startSync } from './syncEngine';
import { FAKE_SESSION, answer, fakes } from './syncEngineFixtures';
import type { PresenceState } from '../api/matrix/presence';

/** Runs everything that is ready now, without moving the clock. */
async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

describe('the presence of the sync loop', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends the presence it is asked for with every request, as it is at that moment', async () => {
    const { deps, syncOnce, dispatch } = fakes([answer('s1'), answer('s2'), answer('s3')]);
    const answers: PresenceState[] = ['online', 'unavailable', 'offline'];
    const presence = vi.fn<() => PresenceState>(() => answers.shift() ?? 'offline');

    const stop = startSync(FAKE_SESSION, dispatch, { ...deps, presence });
    await settle();
    stop();

    expect(syncOnce.mock.calls.map(([, options]) => options.setPresence)).toStrictEqual([
      'online',
      'unavailable',
      'offline',
      'offline',
    ]);
  });

  it('sends none when no presence is given, so the server keeps its default', async () => {
    const { deps, syncOnce, dispatch } = fakes([answer('s1')]);

    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();
    stop();

    expect(syncOnce.mock.calls[0]?.[1]).not.toHaveProperty('setPresence');
  });
});
