/**
 * Tests for what a tracked scrollback reports and how it puts an entry at its
 * bottom (decision 22).
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Scrollback } from './Scrollback';
import type { ScrollHandle, ScrollTracking } from './useScrollTracking';

/** A tracking that records what it hears; every entry sits 300px above the bottom. */
function tracked() {
  const handle = createRef<ScrollHandle>();
  const onSeen = vi.fn<ScrollTracking['onSeen']>();
  const view = { visibleEntries: () => ['a', 'b'], offsetFromBottom: () => -300 };
  return { handle, onSeen, tracking: { handle, onSeen, view } };
}

/** The scrollback holding one keyed line per key. */
function log(tracking: ScrollTracking, ...keys: readonly string[]) {
  return (
    <Scrollback label="log" tracking={tracking}>
      {keys.map((key) => (
        <p key={key}>{key}</p>
      ))}
    </Scrollback>
  );
}

/** Give the jsdom element a layout: 100px of 500, scrollable. */
function sized(element: HTMLElement, scrollTop: number): void {
  Object.defineProperties(element, {
    scrollTop: { configurable: true, value: scrollTop, writable: true },
    clientHeight: { configurable: true, value: 100 },
    scrollHeight: { configurable: true, value: 500 },
  });
}

describe('a tracked scrollback', () => {
  it('reports lines it follows, with the entries in view', () => {
    const { onSeen, tracking } = tracked();
    const view = render(log(tracking, 'a'));

    view.rerender(log(tracking, 'a', 'b'));
    view.rerender(log(tracking, 'a', 'b'));

    expect(onSeen.mock.calls.map(([cause]) => cause)).toStrictEqual(['follow', 'follow']);
    expect(onSeen.mock.calls[0]?.[1]()).toStrictEqual(['a', 'b']);
  });

  it('follows a last line whose entry id changes under the same key', () => {
    const { onSeen, tracking } = tracked();
    const grouped = (newest: string) => (
      <Scrollback label="log" tracking={tracking}>
        {['group'].map((key) => (
          <p data-entry-id={newest} key={key}>
            {key}
          </p>
        ))}
      </Scrollback>
    );
    const view = render(grouped('a'));

    view.rerender(grouped('b'));

    expect(onSeen.mock.calls.map(([cause]) => cause)).toStrictEqual(['follow', 'follow']);
  });

  it('reports the reader’s scrolling but not its own', () => {
    const { onSeen, tracking } = tracked();
    const view = render(log(tracking, 'a'));
    const element = screen.getByRole('log');
    sized(element, 0);
    view.rerender(log(tracking, 'a'));
    onSeen.mockClear();

    fireEvent.scroll(element);

    expect(onSeen).not.toHaveBeenCalled();

    element.scrollTop = 200;
    fireEvent.scroll(element);

    expect(onSeen.mock.calls.map(([cause]) => cause)).toStrictEqual(['scroll']);
  });

  it('puts an entry at the bottom and stops following', () => {
    const { handle, onSeen, tracking } = tracked();
    const view = render(log(tracking, 'a'));
    const element = screen.getByRole('log');
    sized(element, 400);
    onSeen.mockClear();

    handle.current?.scrollToEntry('a');
    fireEvent.scroll(element);
    view.rerender(log(tracking, 'a', 'b'));

    expect(element.scrollTop).toBe(100);
    expect(onSeen).not.toHaveBeenCalled();
  });

  it('answers its bottom entry while it is there', () => {
    const { handle, tracking } = tracked();
    const view = render(log(tracking, 'a'));
    const held = handle.current;

    expect(held?.bottomEntry()).toBe('b');

    view.unmount();

    expect(held?.bottomEntry()).toBeNull();
  });

  it('answers no bottom entry while none is in view', () => {
    const { handle, tracking } = tracked();
    vi.spyOn(tracking.view, 'visibleEntries').mockReturnValue([]);
    render(log(tracking, 'a'));

    expect(handle.current?.bottomEntry()).toBeNull();
  });

  it('does nothing for an ask that outlives it', () => {
    const { handle, tracking } = tracked();
    const view = render(log(tracking, 'a'));
    const held = handle.current;
    const offset = vi.spyOn(tracking.view, 'offsetFromBottom');

    view.unmount();
    held?.scrollToEntry('a');

    expect(offset).not.toHaveBeenCalled();
  });
});
