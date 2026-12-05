/**
 * Tests for the app's re-detection timer (decision 5), on fake timers only:
 * nothing before a day has passed; then once per signed-in origin, with the
 * state updated; the return to the tab checks too; a failure keeps the profile
 * and is retried an hour later.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { REDETECT_CHECK_MS, type UseRedetectDeps, useRedetect } from './useRedetect';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import type { Detect, InstanceProfile } from '../capabilities/detect';
import { cacheProfile } from '../capabilities/profileCache';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { err, ok } from '../lib/result';
import { initialAppState } from '../state/appState';
import { AppStateProvider, useAppState } from '../state/StateContext';
import { createStore } from '../storage/store';
import { memoryBackend } from '../test/memoryBackend';
import { intervalScheduler } from '../views/pollFallback';

const ORIGIN = 'https://wired.example';

const START = new Date('2026-12-04T00:00:00.000Z');

const HOUR = REDETECT_CHECK_MS;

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

/** An account on {@link ORIGIN} with the id {@link id}. */
function account(id: string): StoredAccount {
  return {
    key: accountKey(ORIGIN, id),
    origin: ORIGIN,
    accountId: id,
    handle: `user${id}@wired.example`,
    token: `token-${id}`,
    refreshToken: null,
    expiresAt: null,
  };
}

/** Two accounts on one origin, its profile known. */
const INITIAL = {
  ...initialAppState(),
  accounts: [account('1'), account('2')],
  profiles: new Map([[ORIGIN, OLD]]),
};

/** The provider the hook runs under. */
function Wrapper(props: { readonly children: ReactNode }): JSX.Element {
  return <AppStateProvider initial={INITIAL}>{props.children}</AppStateProvider>;
}

/** Dependencies over a cache holding {@link OLD}, detected at {@link START}. */
function depsWith(detect: Detect): UseRedetectDeps {
  const storage = createStore('profiles', memoryBackend());
  cacheProfile(storage, OLD, START.getTime());
  return { storage, detect, now: () => Date.now(), schedule: intervalScheduler };
}

/** Mounts the hook, answering the profile the state holds for {@link ORIGIN}. */
function mount(deps: UseRedetectDeps | undefined, ready = true) {
  return renderHook(
    () => {
      useRedetect(ready, deps);
      return useAppState().profiles.get(ORIGIN);
    },
    { wrapper: Wrapper },
  );
}

/** Runs the fake clock for {@link ms} and lets the detections settle. */
async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

/** Reports the page as {@link visibility}, as the browser does on a change. */
async function show(visibility: DocumentVisibilityState): Promise<void> {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibility);
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
  });
}

describe(useRedetect, () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: START });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('detects an origin once, at the first hourly check a day on', async () => {
    const detect = vi.fn<Detect>().mockResolvedValue(ok(NEW));
    const { result } = mount(depsWith(detect));

    await advance(23 * HOUR);

    expect(detect).not.toHaveBeenCalled();
    expect(result.current).toBe(OLD);

    await advance(HOUR);

    expect(detect).toHaveBeenCalledExactlyOnceWith(ORIGIN);
    expect(result.current).toBe(NEW);
  });

  it('checks when the page becomes visible again, not when it is hidden', async () => {
    const detect = vi.fn<Detect>().mockResolvedValue(ok(NEW));
    const { result } = mount(depsWith(detect));
    vi.setSystemTime(START.getTime() + 25 * HOUR);

    await show('hidden');

    expect(detect).not.toHaveBeenCalled();

    await show('visible');

    expect(detect).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(NEW);
  });

  it('keeps the profile when detection fails and retries an hour later', async () => {
    const detect = vi
      .fn<Detect>()
      .mockResolvedValueOnce(err({ kind: 'network', message: 'down' }))
      .mockResolvedValueOnce(ok(NEW));
    const { result } = mount(depsWith(detect));

    await advance(24 * HOUR);

    expect(detect).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(OLD);

    await advance(HOUR);

    expect(detect).toHaveBeenCalledTimes(2);
    expect(result.current).toBe(NEW);
  });

  it('does nothing before startup is ready', () => {
    mount(depsWith(vi.fn<Detect>()), false);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('runs one timer on the real dependencies and stops it on unmount', () => {
    const { unmount } = mount(undefined);

    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
