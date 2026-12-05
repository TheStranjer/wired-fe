import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useNow } from './useNow';

const START = new Date('2026-12-05T14:02:00.000Z');

/** Say the page is {@link state} and tell the listeners. */
function turnPage(state: DocumentVisibilityState): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

/** Let {@link ms} of fake time pass. */
function pass(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe(useNow, () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: START });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps one interval however many use it, and none once nobody does', () => {
    const interval = vi.spyOn(globalThis, 'setInterval');
    const first = renderHook(() => useNow());
    const second = renderHook(() => useNow());

    expect(interval).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);

    first.unmount();

    expect(vi.getTimerCount()).toBe(1);

    second.unmount();

    expect(vi.getTimerCount()).toBe(0);
  });

  it('hands every user the new moment every 15 seconds', () => {
    const first = renderHook(() => useNow());
    const second = renderHook(() => useNow());

    pass(15_000);

    expect(first.result.current.getTime()).toBe(START.getTime() + 15_000);
    expect(second.result.current.getTime()).toBe(START.getTime() + 15_000);
  });

  it('pauses while the page is hidden and catches up when it shows again', () => {
    const { result } = renderHook(() => useNow());

    turnPage('hidden');
    pass(60_000);

    expect(vi.getTimerCount()).toBe(0);
    expect(result.current.getTime()).toBe(START.getTime());

    turnPage('visible');

    expect(result.current.getTime()).toBe(START.getTime() + 60_000);
    expect(vi.getTimerCount()).toBe(1);
  });

  it('starts no interval when mounted on a hidden page', () => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

    renderHook(() => useNow());

    expect(vi.getTimerCount()).toBe(0);
  });
});
