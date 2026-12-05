/**
 * Tests for hearing the reader come back (decision 22): focus and becoming
 * visible, at most once per 30 s.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { watchReturn } from './watchReturn';

/** A window and a document the test fires events on. */
function fakePage() {
  const window = new EventTarget();
  const visibility: { visibilityState: DocumentVisibilityState } = { visibilityState: 'visible' };
  const document = Object.assign(new EventTarget(), visibility);
  return { window, document };
}

describe(watchReturn, () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('hears focus and becoming visible, as one event, once per 30 s', () => {
    const page = fakePage();
    const back = vi.fn<() => void>();
    watchReturn(back, page);

    page.window.dispatchEvent(new Event('focus'));
    page.document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(29_999);
    page.window.dispatchEvent(new Event('focus'));

    expect(back).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    page.document.dispatchEvent(new Event('visibilitychange'));

    expect(back).toHaveBeenCalledTimes(2);
  });

  it('does not count the page being hidden', () => {
    const page = fakePage();
    const back = vi.fn<() => void>();
    watchReturn(back, page);
    page.document.visibilityState = 'hidden';

    page.document.dispatchEvent(new Event('visibilitychange'));

    expect(back).not.toHaveBeenCalled();
  });

  it('stops when told, and listens to the real page by default', () => {
    const back = vi.fn<() => void>();
    const stop = watchReturn(back);
    window.dispatchEvent(new Event('focus'));
    stop();
    vi.advanceTimersByTime(30_000);
    window.dispatchEvent(new Event('focus'));

    expect(back).toHaveBeenCalledTimes(1);
  });
});
