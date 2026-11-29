/**
 * Tests for the read marker throttle (WFE-377), on fake timers: the first
 * event goes out at once, later ones wait out the two-second gap and the
 * newest of them wins, an event already sent is not sent again, one whose
 * send failed goes out again when it next comes up, and nothing is sent
 * for no event.
 */
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MARKER_INTERVAL_MS, useThrottledMarker } from './useThrottledMarker';

/** Renders the hook for {@link first}; `show` changes the event. */
function mount(send: (eventId: string) => Promise<boolean>, first: string | null) {
  const view = renderHook(
    ({ eventId }) => {
      useThrottledMarker(eventId, send);
    },
    { initialProps: { eventId: first } },
  );
  return {
    show: (eventId: string | null): void => {
      view.rerender({ eventId });
    },
    unmount: (): void => {
      view.unmount();
    },
  };
}

describe(useThrottledMarker, () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends the first event at once', () => {
    const send = vi.fn(async () => await Promise.resolve(true));

    mount(send, '$1');

    expect(send).toHaveBeenCalledExactlyOnceWith('$1');
  });

  it('sends nothing for no event', () => {
    const send = vi.fn(async () => await Promise.resolve(true));

    mount(send, null);

    expect(send).not.toHaveBeenCalled();
  });

  it('holds a newer event back until the gap has passed, and sends only the newest', () => {
    const send = vi.fn(async () => await Promise.resolve(true));
    const view = mount(send, '$1');

    vi.advanceTimersByTime(500);
    view.show('$2');
    vi.advanceTimersByTime(500);
    view.show('$3');
    vi.advanceTimersByTime(MARKER_INTERVAL_MS - 1001);

    expect(send).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);

    expect(send.mock.calls).toStrictEqual([['$1'], ['$3']]);
  });

  it('sends a newer event at once when the gap has already passed', () => {
    const send = vi.fn(async () => await Promise.resolve(true));
    const view = mount(send, '$1');

    vi.advanceTimersByTime(MARKER_INTERVAL_MS);
    view.show('$2');

    expect(send.mock.calls).toStrictEqual([['$1'], ['$2']]);
  });

  it('does not send an event it has sent', () => {
    const send = vi.fn(async () => await Promise.resolve(true));
    const view = mount(send, '$1');

    view.show(null);
    vi.advanceTimersByTime(MARKER_INTERVAL_MS);
    view.show('$1');

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sends an event again when its send failed and it comes up again', async () => {
    const send = vi.fn(async () => await Promise.resolve(false));
    const view = mount(send, '$1');
    await vi.advanceTimersByTimeAsync(MARKER_INTERVAL_MS);

    view.show(null);
    view.show('$1');

    expect(send).toHaveBeenCalledTimes(2);
  });

  it('drops a held event when it unmounts', () => {
    const send = vi.fn(async () => await Promise.resolve(true));
    const view = mount(send, '$1');
    view.show('$2');

    view.unmount();
    vi.advanceTimersByTime(MARKER_INTERVAL_MS);

    expect(send.mock.calls).toStrictEqual([['$1']]);
  });
});
