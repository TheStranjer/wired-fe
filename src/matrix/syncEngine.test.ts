/**
 * Tests for the sync loop with a fake `syncOnce` and fake timers: the first
 * request, a continued `since`, the one `matrixSynced` action per response, the
 * listeners going first, dropped rooms printed, and stop aborting the request
 * in flight. Backoff and expiry are in syncEngine.errors.test.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startSync } from './syncEngine';
import { FAKE_SESSION, answer, fakes, response } from './syncEngineFixtures';
import { onSync } from './syncEvents';
import type { ApiError } from '../api/errors';
import malformed from '../api/fixtures/matrix/sync_malformed_room.json';
import type { SyncResponse } from '../api/schemas/matrix/sync';
import { type Result, ok } from '../lib/result';

/** Runs everything that is ready now, without moving the clock. */
async function settle(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

describe(startSync, () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('asks for an initial sync without waiting, then continues from next_batch for 30 s', async () => {
    const { deps, syncOnce, filterIdFor, dispatch } = fakes([answer('s1'), answer('s2')]);

    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();
    stop();

    expect(syncOnce.mock.calls.map(([, options]) => options)).toStrictEqual([
      { timeoutMs: 0, filterId: 'f1' },
      { since: 's1', timeoutMs: 30000, filterId: 'f1' },
      { since: 's2', timeoutMs: 30000, filterId: 'f1' },
    ]);
    expect(filterIdFor).toHaveBeenCalledTimes(1);
    expect(syncOnce.mock.calls[0]?.[0]).toBe(FAKE_SESSION);
  });

  it('dispatches one matrixSynced action per response', async () => {
    const { deps, dispatch } = fakes([answer('s1'), answer('s2')]);

    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();
    stop();

    expect(dispatch.mock.calls.map(([action]) => action)).toStrictEqual([
      { type: 'matrixSynced', accountKey: FAKE_SESSION.accountKey, response: response('s1') },
      { type: 'matrixSynced', accountKey: FAKE_SESSION.accountKey, response: response('s2') },
    ]);
  });

  it('prints a warning for every room the response had to drop, after the action', async () => {
    const dropped = response('s1', malformed).dropped_rooms;
    const { deps, dispatch } = fakes([ok(response('s1', malformed))]);

    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();
    stop();

    expect(dropped.length).toBeGreaterThan(0);
    expect(dispatch.mock.calls.map(([action]) => action.type)).toStrictEqual([
      'matrixSynced',
      ...dropped.map(() => 'print'),
    ]);
    expect(dispatch.mock.calls.map(([action]) => action).slice(1)).toMatchObject(
      dropped.map((room) => ({ level: 'warn', text: room.message })),
    );
  });

  it('hands the response to the listeners before the reducer', async () => {
    const { deps, dispatch } = fakes([answer('s1')]);
    const seen: string[] = [];
    dispatch.mockImplementation(() => seen.push('dispatch'));
    const off = onSync((sections) => seen.push(`listener ${sections.nextBatch}`));

    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();
    stop();
    off();

    expect(seen).toStrictEqual(['listener s1', 'dispatch']);
  });

  it('aborts the request in flight when stopped, and asks for nothing more', async () => {
    const { deps, dispatch, syncOnce, signals } = fakes([answer('s1')]);
    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();

    stop();
    await vi.advanceTimersByTimeAsync(60000);

    expect(signals[1]?.aborted).toBe(true);
    expect(syncOnce).toHaveBeenCalledTimes(2);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it('takes nothing in from a response that arrives after stop', async () => {
    const { deps, dispatch, syncOnce } = fakes([]);
    let release: (result: Result<SyncResponse, ApiError>) => void = () => undefined;
    syncOnce.mockImplementationOnce(
      async () =>
        await new Promise((resolve) => {
          release = resolve;
        }),
    );
    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();

    stop();
    release(ok(response('late')));
    await settle();

    expect(dispatch).not.toHaveBeenCalled();
    expect(syncOnce).toHaveBeenCalledTimes(1);
  });

  it('can be stopped twice', async () => {
    const { deps, dispatch } = fakes([]);
    const stop = startSync(FAKE_SESSION, dispatch, deps);
    await settle();

    stop();
    stop();
    await settle();

    expect(deps.syncOnce).toHaveBeenCalledTimes(1);
  });
});
