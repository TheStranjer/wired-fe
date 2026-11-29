/**
 * Tests for the sync set: which accounts want a loop (a Matrix session, not
 * expired), and how a running set is reconciled with that: a loop starts for a
 * new account, stays through a refresh, restarts when the identity changes and
 * stops when the account is gone.
 */
import { describe, expect, it, vi } from 'vitest';

import {
  type RunningSync,
  type WantedSync,
  reconcileSyncs,
  stopAllSyncs,
  wantedSyncs,
} from './matrixSyncs';
import { FAKE_SESSION } from '../matrix/syncEngineFixtures';
import { MATRIX_PROFILE, matrixSetup } from '../test/matrixSession';
import { setup } from '../test/refreshHarness';

/** A wanted loop with {@link signature}. */
function want(signature: string): WantedSync {
  return { signature, session: FAKE_SESSION };
}

describe(wantedSyncs, () => {
  it('wants a loop for an account with a Matrix session', () => {
    const { deps, key } = matrixSetup();

    const wanted = wantedSyncs(deps, deps.getState());

    expect([...wanted.keys()]).toStrictEqual([key]);
    expect(wanted.get(key)?.signature).toBe('@lain:wired.example ABCDEFGHIJ https://wired.example');
    expect(wanted.get(key)?.session.accountKey).toBe(key);
  });

  it('wants none while the instance is not known to have Matrix', () => {
    const { deps } = matrixSetup(false);

    expect(wantedSyncs(deps, deps.getState()).size).toBe(0);
  });

  it('wants none for an account without a Matrix identity', () => {
    const { deps } = setup();
    deps.dispatch({ type: 'profile', profile: MATRIX_PROFILE });

    expect(wantedSyncs(deps, deps.getState()).size).toBe(0);
  });

  it('wants none for an expired account', () => {
    const { deps, key } = matrixSetup();
    deps.dispatch({ type: 'accountExpired', accountKey: key });

    expect(wantedSyncs(deps, deps.getState()).size).toBe(0);
  });
});

describe(reconcileSyncs, () => {
  it('starts a loop for a wanted account and keeps it while nothing changes', () => {
    const running = new Map<string, RunningSync>();
    const stop = vi.fn();
    const start = vi.fn(() => stop);
    const wanted = new Map([['a', want('one')]]);

    reconcileSyncs(running, wanted, start);
    reconcileSyncs(running, wanted, start);

    expect(start).toHaveBeenCalledExactlyOnceWith(FAKE_SESSION);
    expect(stop).not.toHaveBeenCalled();
    expect([...running.keys()]).toStrictEqual(['a']);
  });

  it('restarts a loop whose signature changed', () => {
    const running = new Map<string, RunningSync>();
    const stop = vi.fn();
    const start = vi.fn(() => stop);
    reconcileSyncs(running, new Map([['a', want('one')]]), start);

    reconcileSyncs(running, new Map([['a', want('two')]]), start);

    expect(stop).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledTimes(2);
    expect(running.get('a')?.signature).toBe('two');
  });

  it('stops the loop of an account that is no longer wanted and keeps the others', () => {
    const running = new Map<string, RunningSync>();
    const stops = { a: vi.fn(), b: vi.fn() };
    const start = vi.fn((): (() => void) => stops.a);
    reconcileSyncs(running, new Map([['a', want('one')]]), start);
    running.set('b', { signature: 'one', stop: stops.b });

    reconcileSyncs(running, new Map([['b', want('one')]]), start);

    expect(stops.a).toHaveBeenCalledTimes(1);
    expect(stops.b).not.toHaveBeenCalled();
    expect([...running.keys()]).toStrictEqual(['b']);
  });
});

describe(stopAllSyncs, () => {
  it('stops every loop and forgets them', () => {
    const stop = vi.fn();
    const running = new Map<string, RunningSync>([
      ['a', { signature: 'one', stop }],
      ['b', { signature: 'one', stop }],
    ]);

    stopAllSyncs(running);

    expect(stop).toHaveBeenCalledTimes(2);
    expect(running.size).toBe(0);
  });
});
