/**
 * Tests for the browser's catch-up signals (decision 21) with fake timers and
 * a fake document: the 2-minute rule, `online`, and the real page by default.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type CatchUpSignalEnv, RESUME_MIN_AWAY_MS, useCatchUpSignals } from './useCatchUpSignals';
import { bufferFor } from '../state/selectors';
import { AppStateProvider, useAppState } from '../state/StateContext';
import { A_HOME_REF, A_HOME_WINDOW, catchUpDesk } from '../test/catchUpDesk';

class FakeDocument extends EventTarget {
  visibilityState: DocumentVisibilityState;

  constructor(visibility: DocumentVisibilityState = 'visible') {
    super();
    this.visibilityState = visibility;
  }

  turn(visibility: DocumentVisibilityState): void {
    this.visibilityState = visibility;
    act(() => {
      this.dispatchEvent(new Event('visibilitychange'));
    });
  }
}

function fakeEnv(page = new FakeDocument()) {
  const net = new EventTarget();
  const env: CatchUpSignalEnv = { document: page, window: net, now: () => Date.now() };
  return { env, page, net };
}

function Provided({ children }: { readonly children: ReactNode }): JSX.Element {
  return <AppStateProvider initial={catchUpDesk([A_HOME_REF])}>{children}</AppStateProvider>;
}

/** Mount the hook over {@link env}; `asks` reads how often the home window was asked. */
function listen(env?: CatchUpSignalEnv) {
  const view = renderHook(
    () => {
      useCatchUpSignals(env);
      return bufferFor(useAppState(), A_HOME_WINDOW).catchUps;
    },
    { wrapper: Provided },
  );
  return { asks: (): number => view.result.current, unmount: view.unmount };
}

describe(useCatchUpSignals, () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('says nothing of a tab hidden for 1:59', () => {
    const { env, page } = fakeEnv();
    const { asks } = listen(env);

    page.turn('hidden');
    vi.advanceTimersByTime(RESUME_MIN_AWAY_MS - 1000);
    page.turn('visible');

    expect(asks()).toBe(0);
  });

  it('reports one resume for a tab hidden for 2:00', () => {
    const { env, page } = fakeEnv();
    const { asks } = listen(env);

    page.turn('hidden');
    vi.advanceTimersByTime(RESUME_MIN_AWAY_MS);
    page.turn('visible');
    page.turn('visible');

    expect(asks()).toBe(1);
  });

  it('counts from the start for a tab that loaded hidden', () => {
    const { env, page } = fakeEnv(new FakeDocument('hidden'));
    const { asks } = listen(env);

    vi.advanceTimersByTime(RESUME_MIN_AWAY_MS);
    page.turn('visible');

    expect(asks()).toBe(1);
  });

  it('reports the network coming back', () => {
    const { env, net } = fakeEnv();
    const { asks } = listen(env);

    act(() => {
      net.dispatchEvent(new Event('online'));
    });

    expect(asks()).toBe(1);
  });

  it('stops listening when unmounted', () => {
    const { env, page, net } = fakeEnv();
    const removedFromPage = vi.spyOn(page, 'removeEventListener');
    const removedFromNet = vi.spyOn(net, 'removeEventListener');

    listen(env).unmount();

    expect(removedFromPage).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    expect(removedFromNet).toHaveBeenCalledWith('online', expect.any(Function));
  });

  it('listens to the real page and clock by default', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const { asks } = listen();

    vi.advanceTimersByTime(RESUME_MIN_AWAY_MS);
    visibility.mockReturnValue('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(asks()).toBe(1);
  });
});
