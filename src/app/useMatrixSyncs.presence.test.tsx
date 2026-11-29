/**
 * Tests for the presence `useMatrixSyncs` hands each sync loop (WFE-378), with
 * fake timers: online while the page is visible and in use, unavailable once it
 * is hidden or five minutes idle, unavailable while `/away` holds, and offline
 * when `matrixShareActivity` is off. The loop itself is a spy; its `presence`
 * dependency is called the way the loop calls it before each request.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useMatrixSyncs } from './useMatrixSyncs';
import { setAway } from '../matrix/outgoingPresence';
import { startSync } from '../matrix/syncEngine';
import { RefresherProvider } from '../state/RefreshContext';
import { AppStateProvider, useAppDispatch } from '../state/StateContext';
import { matrixSetup } from '../test/matrixSession';

vi.mock(import('../matrix/syncEngine'), () => ({ startSync: vi.fn() }));

/** Makes the document report {@link state} as its visibility. */
function showing(state: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
}

/** Mounts the hook for lain with Matrix and returns the presence the loop would send now, and the dispatcher. */
function mount() {
  const { deps, key } = matrixSetup();
  if (deps.refresher === null) {
    throw new Error('no refresher');
  }
  const { refresher } = deps;
  const wrapper = (props: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={deps.getState()}>
      <RefresherProvider refresher={refresher}>{props.children}</RefresherProvider>
    </AppStateProvider>
  );
  const view = renderHook(
    () => {
      useMatrixSyncs();
      return useAppDispatch();
    },
    { wrapper },
  );
  const presence = (): string | undefined => {
    const loop = vi.mocked(startSync).mock.calls[0]?.[2];
    return loop?.presence?.();
  };
  return { view, key, presence };
}

describe('the presence of the loops useMatrixSyncs starts', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    showing('visible');
    vi.mocked(startSync).mockReset().mockReturnValue(vi.fn());
  });

  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(document, 'visibilityState');
  });

  it('is online while the page is visible and in use', () => {
    const { presence } = mount();

    expect(presence()).toBe('online');
  });

  it('turns unavailable when the page is hidden, and online again when it is back', () => {
    const { presence } = mount();

    showing('hidden');
    document.dispatchEvent(new Event('visibilitychange'));

    expect(presence()).toBe('unavailable');

    showing('visible');
    document.dispatchEvent(new Event('visibilitychange'));

    expect(presence()).toBe('online');
  });

  it('turns unavailable after five minutes without input, and online again on a key press', () => {
    const { presence } = mount();

    vi.advanceTimersByTime(5 * 60 * 1000 - 1);

    expect(presence()).toBe('online');

    vi.advanceTimersByTime(1);

    expect(presence()).toBe('unavailable');

    document.dispatchEvent(new Event('keydown'));

    expect(presence()).toBe('online');
  });

  it('stays unavailable while /away holds, and follows the page again after /back', () => {
    const { presence, key } = mount();

    setAway(key, true);

    expect(presence()).toBe('unavailable');

    setAway(key, false);

    expect(presence()).toBe('online');
  });

  it('is offline when matrixShareActivity is off, and follows the setting back on', () => {
    const { view, presence } = mount();

    act(() => {
      view.result.current({ type: 'settings', settings: { matrixShareActivity: false } });
    });

    expect(presence()).toBe('offline');

    act(() => {
      view.result.current({ type: 'settings', settings: { matrixShareActivity: true } });
    });

    expect(presence()).toBe('online');
  });

  it('stops watching the page when the shell unmounts', () => {
    const { view, presence } = mount();
    view.unmount();

    vi.advanceTimersByTime(10 * 60 * 1000);

    expect(presence()).toBe('online');
  });
});
