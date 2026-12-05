/**
 * Tests for the filter cache (decision 15): fetched once per signed-in account,
 * refetched on return after two minutes hidden, and the `filtersV1` flag
 * dropped on a 404. Only the clock is faked.
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RESUME_AFTER_MS, useFilters } from './useFilters';
import wired from '../api/fixtures/filter/wired.json';
import { hasFeature } from '../capabilities/capabilities';
import type { InstanceProfile } from '../capabilities/detect';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import type { AppState } from '../state/appState';
import {
  AppStateProvider,
  type Dispatch,
  useAppDispatch,
  useAppState,
} from '../state/StateContext';
import { FILTER_ACCOUNT, FILTER_PROFILES, filterDesk } from '../test/filterDesk';
import { server } from '../test/server';

const { origin, key } = FILTER_ACCOUNT;

/** The instance profile `state` holds; the setup fails without one. */
function profileOf(state: AppState): InstanceProfile {
  const profile = state.profiles.get(origin);
  if (profile === undefined) {
    throw new Error('no profile');
  }
  return profile;
}

/** A signed-in state whose instance has `filtersV1`. */
function ready(): AppState {
  const capabilities = capabilitiesOn('wired', ['filtersV1']);
  const profile = { origin, title: 'Wired', capabilities };
  return { ...filterDesk(), filters: new Map(), profiles: new Map([[origin, profile]]) };
}

/** Answer the filter list with `status`; returns the count of requests. */
function serve(status = 200): () => number {
  let asked = 0;
  server.use(
    http.get(`${origin}/api/v1/filters`, () => {
      asked += 1;
      return HttpResponse.json(status === 200 ? wired : { error: 'no' }, { status });
    }),
  );
  return () => asked;
}

/** What a mounted hook shows: the state, and the dispatch that changes it. */
type Mounted = { readonly state: AppState; readonly dispatch: Dispatch };

/** Mount the hook over {@link ready} and read the state. */
function mount(isReady = true): { readonly current: Mounted } {
  const wrapper = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={ready()}>{children}</AppStateProvider>
  );
  const { result } = renderHook(
    () => {
      useFilters(isReady, FILTER_PROFILES);
      return { state: useAppState(), dispatch: useAppDispatch() };
    },
    { wrapper },
  );
  return result;
}

/** Whether the instance in `state` still carries `filtersV1`. */
function offers(state: AppState): boolean {
  return hasFeature(profileOf(state).capabilities, 'filtersV1');
}

/** The page is hidden for `ms`, then shown again. */
function away(ms: number): void {
  const visibility = vi.spyOn(document, 'visibilityState', 'get');
  act(() => {
    visibility.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    vi.setSystemTime(Date.now() + ms);
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

describe(useFilters, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('fetches the account filters once into the state', async () => {
    const asked = serve();
    const state = mount();

    await waitFor(() => {
      expect(state.current.state.filters.get(key)).toStrictEqual(wired);
    });

    act(() => {
      state.current.dispatch({ type: 'profile', profile: { ...profileOf(ready()) } });
    });

    expect(asked()).toBe(1);
  });

  it('asks nothing before startup is done', () => {
    const state = mount(false);

    expect(state.current.state.filters.size).toBe(0);
  });

  it('fetches again on return after two minutes hidden, not sooner', async () => {
    const asked = serve();
    const state = mount();
    await waitFor(() => {
      expect(state.current.state.filters.has(key)).toBe(true);
    });

    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    away(RESUME_AFTER_MS - 1);
    away(RESUME_AFTER_MS);

    await waitFor(() => {
      expect(asked()).toBe(2);
    });
  });

  it('drops the flag when the instance has no filter list', async () => {
    serve(404);
    const state = mount();

    await waitFor(() => {
      expect(offers(state.current.state)).toBe(false);
    });
  });

  it('keeps the flag on a passing failure', async () => {
    const asked = serve(500);
    const state = mount();

    await waitFor(() => {
      expect(asked()).toBeGreaterThan(0);
    });

    expect(offers(state.current.state)).toBe(true);
    expect(state.current.state.filters.size).toBe(0);
  });
});
