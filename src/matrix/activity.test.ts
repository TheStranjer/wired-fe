/**
 * Tests for the activity watch with fake timers: input events and the page
 * coming back into view reset the idle time, the Page Visibility state is
 * read live, and stopping removes the listeners.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { watchActivity } from './activity';

/** Makes the document report {@link state} as its visibility. */
function showing(state: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
}

describe(watchActivity, () => {
  beforeEach(() => {
    vi.useFakeTimers();
    showing('visible');
  });

  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(document, 'visibilityState');
  });

  it('counts the time since it started as idle time', () => {
    const watch = watchActivity(document);

    vi.advanceTimersByTime(90_000);

    expect(watch.idleMs()).toBe(90_000);

    watch.stop();
  });

  it.each(['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'])(
    'resets the idle time on %s',
    (type) => {
      const watch = watchActivity(document);
      vi.advanceTimersByTime(60_000);

      document.dispatchEvent(new Event(type));

      expect(watch.idleMs()).toBe(0);

      watch.stop();
    },
  );

  it('resets the idle time when the page becomes visible again', () => {
    const watch = watchActivity(document);
    showing('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(60_000);

    expect(watch.visible()).toBe(false);
    expect(watch.idleMs()).toBe(60_000);

    showing('visible');
    document.dispatchEvent(new Event('visibilitychange'));

    expect(watch.visible()).toBe(true);
    expect(watch.idleMs()).toBe(0);

    watch.stop();
  });

  it('does not count the page being hidden as use', () => {
    const watch = watchActivity(document);
    vi.advanceTimersByTime(30_000);

    showing('hidden');
    document.dispatchEvent(new Event('visibilitychange'));

    expect(watch.idleMs()).toBe(30_000);

    watch.stop();
  });

  it('stops listening once stopped', () => {
    const watch = watchActivity(document);
    watch.stop();
    vi.advanceTimersByTime(60_000);

    document.dispatchEvent(new Event('keydown'));
    showing('visible');
    document.dispatchEvent(new Event('visibilitychange'));

    expect(watch.idleMs()).toBe(60_000);
  });
});
