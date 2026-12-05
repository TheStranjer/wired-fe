/**
 * Tests for the scrollback's two seams for new posts (decision 21): what it
 * says about following on each scroll, and which jumps it scrolls for.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Scrollback } from './Scrollback';

/** Give jsdom the `scrollTo` it lacks; the returned mock records the calls. */
function fakeScrollTo() {
  const scrollTo = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
    configurable: true,
    value: scrollTo,
  });
  return scrollTo;
}

describe(Scrollback, () => {
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
  });

  it('says on each scroll whether it follows', () => {
    const onFollowChange = vi.fn();
    render(
      <Scrollback label="home" onFollowChange={onFollowChange}>
        one
      </Scrollback>,
    );
    const log = screen.getByRole('log');
    Object.defineProperties(log, {
      scrollTop: { configurable: true, value: 100, writable: true },
      clientHeight: { configurable: true, value: 100 },
      scrollHeight: { configurable: true, value: 500 },
    });

    fireEvent.scroll(log);
    log.scrollTop = 400;
    fireEvent.scroll(log);

    expect(onFollowChange.mock.calls).toStrictEqual([[false], [true]]);
  });

  it('does not replay a jump asked before it mounted, nor scroll without a target', () => {
    const scrollTo = fakeScrollTo();
    const view = render(
      <Scrollback jumpSeq={3} label="home">
        <div data-jump-target="">one</div>
      </Scrollback>,
    );

    view.rerender(
      <Scrollback jumpSeq={4} label="home">
        <div>one</div>
      </Scrollback>,
    );

    expect(scrollTo).not.toHaveBeenCalled();
  });
});
