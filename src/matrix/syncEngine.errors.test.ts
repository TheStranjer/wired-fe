/**
 * Tests for the sync loop's failures with a fake `syncOnce` and fake timers:
 * the 1, 2, 4, 8, 16 s backoff and its cap, the reset after a success, a 429's
 * `retry_after_ms`, a failing filter upload, stopping during a wait, and the
 * stop on an expired session.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { backoffMs } from './syncBackoff';
import { startSync } from './syncEngine';
import {
  FAKE_SESSION,
  NETWORK,
  UNKNOWN_TOKEN,
  answer,
  fail,
  fakes,
  limited,
} from './syncEngineFixtures';
import { err } from '../lib/result';

/** Runs everything that is ready now, without moving the clock. */
async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

describe(backoffMs, () => {
  it.each([
    [1, 1000],
    [2, 2000],
    [3, 4000],
    [4, 8000],
    [5, 16000],
    [6, 16000],
    [40, 16000],
  ])('waits after %i failures in a row: %i ms', (failures, wait) => {
    expect(backoffMs(failures)).toBe(wait);
  });
});

describe('the sync loop after a failure', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retries after 1, 2, 4, 8, then 16 s, capped at 16 s', async () => {
    const { deps, dispatch, syncOnce } = fakes(Array.from({ length: 7 }, () => fail(NETWORK)));
    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();

    expect(syncOnce).toHaveBeenCalledTimes(1);

    let calls = 1;
    for (const wait of [1000, 2000, 4000, 8000, 16000, 16000]) {
      await vi.advanceTimersByTimeAsync(wait - 1);

      expect(syncOnce).toHaveBeenCalledTimes(calls);

      await vi.advanceTimersByTimeAsync(1);
      calls += 1;

      expect(syncOnce).toHaveBeenCalledTimes(calls);
    }
    stop();
  });

  it('retries the initial sync as an initial sync', async () => {
    const { deps, dispatch, syncOnce } = fakes([fail(NETWORK)]);
    const stop = startSync(FAKE_SESSION, dispatch, deps);

    await vi.advanceTimersByTimeAsync(1000);
    stop();

    expect(syncOnce.mock.calls[1]?.[1]).toStrictEqual({ timeoutMs: 0, filterId: 'f1' });
  });

  it('starts the backoff over after a success', async () => {
    const { deps, dispatch, syncOnce } = fakes([
      fail(NETWORK),
      fail(NETWORK),
      answer('s1'),
      fail(NETWORK),
    ]);
    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await vi.advanceTimersByTimeAsync(3000);

    expect(syncOnce).toHaveBeenCalledTimes(4);

    await vi.advanceTimersByTimeAsync(999);

    expect(syncOnce).toHaveBeenCalledTimes(4);

    await vi.advanceTimersByTimeAsync(1);

    expect(syncOnce).toHaveBeenCalledTimes(5);

    stop();
  });

  it('keeps the since of the last response through a failure', async () => {
    const { deps, dispatch, syncOnce } = fakes([answer('s1'), fail(NETWORK)]);
    const stop = startSync(FAKE_SESSION, dispatch, deps);

    await vi.advanceTimersByTimeAsync(1000);
    stop();

    expect(syncOnce.mock.calls[2]?.[1]).toStrictEqual({
      since: 's1',
      timeoutMs: 30000,
      filterId: 'f1',
    });
  });

  it('waits as long as a 429 asks when that is longer than the backoff', async () => {
    const { deps, dispatch, syncOnce } = fakes([fail(limited(5000))]);
    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await vi.advanceTimersByTimeAsync(4999);

    expect(syncOnce).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);

    expect(syncOnce).toHaveBeenCalledTimes(2);

    stop();
  });

  it('keeps the backoff when a 429 names a shorter wait or none', async () => {
    const { deps, dispatch, syncOnce } = fakes([fail(limited(10)), fail(limited(null))]);
    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await vi.advanceTimersByTimeAsync(999);

    expect(syncOnce).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1);

    expect(syncOnce).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(1999);

    expect(syncOnce).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(1);

    expect(syncOnce).toHaveBeenCalledTimes(3);

    stop();
  });

  it('retries a filter that could not be uploaded before it asks for anything', async () => {
    const { deps, dispatch, syncOnce, filterIdFor } = fakes([answer('s1')]);
    filterIdFor.mockResolvedValueOnce(err(NETWORK));
    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();

    expect(syncOnce).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000);
    stop();

    expect(filterIdFor).toHaveBeenCalledTimes(2);
    expect(syncOnce.mock.calls[0]?.[1]).toStrictEqual({ timeoutMs: 0, filterId: 'f1' });
  });

  it('stops waiting when stopped, and does not ask again', async () => {
    const { deps, dispatch, syncOnce } = fakes([fail(NETWORK)]);
    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();

    stop();
    await vi.advanceTimersByTimeAsync(60000);

    expect(syncOnce).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops by itself when the session expired', async () => {
    const { deps, dispatch, syncOnce } = fakes([answer('s1'), fail(UNKNOWN_TOKEN)]);
    startSync(FAKE_SESSION, dispatch, deps);

    await vi.advanceTimersByTimeAsync(60000);

    expect(syncOnce).toHaveBeenCalledTimes(2);
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops when the filter upload finds the session expired', async () => {
    const { deps, dispatch, syncOnce } = fakes([], err(UNKNOWN_TOKEN));
    startSync(FAKE_SESSION, dispatch, deps);

    await vi.advanceTimersByTimeAsync(60000);

    expect(syncOnce).not.toHaveBeenCalled();
  });
});
