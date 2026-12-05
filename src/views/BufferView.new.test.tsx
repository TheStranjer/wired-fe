/**
 * Tests for what a scrollback shows of new posts (decision 21): the divider
 * with its plurals, the jump button found by role and name, the scroll it asks
 * for, and the one announcement. jsdom has no layout, so the metrics and
 * `scrollTo` are faked and what is asserted is the call.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { BufferView } from './BufferView';
import type { AppState } from '../state/appState';
import type { AppAction } from '../state/reducer';
import { AppStateProvider, useAppDispatch, type Dispatch } from '../state/StateContext';
import { HOME_ID, LEFT, SCROLLED_UP, after, arriving, freshDesk } from '../test/freshDesk';

/** Where the jump's target pretends to sit, in pixels from the top. */
const TARGET_TOP = 120;

/** Give jsdom the scroll and layout it lacks; the returned mock records the scrolls. */
function fakeScrolling() {
  const scrollTo = vi.fn();
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
    configurable: true,
    value: scrollTo,
  });
  Object.defineProperty(HTMLElement.prototype, 'offsetTop', {
    configurable: true,
    get: () => TARGET_TOP,
  });
  return scrollTo;
}

/** Hands the app's dispatch out to the test. */
function Grab(props: { readonly onDispatch: (dispatch: Dispatch) => void }) {
  const dispatch = useAppDispatch();
  const { onDispatch } = props;
  useEffect(() => {
    onDispatch(dispatch);
  }, [dispatch, onDispatch]);
  return null;
}

/** The home window's scrollback over {@link state}, and a way to act on it. */
function shown(state: AppState) {
  const box: { dispatch: Dispatch } = { dispatch: () => undefined };
  render(
    <AppStateProvider initial={state}>
      <BufferView label="home" windowId={HOME_ID} />
      <Grab
        onDispatch={(dispatch) => {
          box.dispatch = dispatch;
        }}
      />
    </AppStateProvider>,
  );
  return (action: AppAction): void => {
    act(() => {
      box.dispatch(action);
    });
  };
}

/** Scroll the log to {@link scrollTop} of a 500-pixel history, 100 on screen. */
function scrollLog(scrollTop: number): void {
  const log = screen.getByRole('log', { name: 'home' });
  Object.defineProperties(log, {
    scrollTop: { configurable: true, value: scrollTop, writable: true },
    clientHeight: { configurable: true, value: 100 },
    scrollHeight: { configurable: true, value: 500 },
  });
  fireEvent.scroll(log);
}

describe('the new divider', () => {
  it('sits above the first new post and counts them', () => {
    const send = shown(after(freshDesk(), LEFT));

    send(arriving('a'));

    expect(screen.getByRole('log')).toHaveTextContent('── 1 new ──');

    send(arriving('b'));
    const lines = Array.from(screen.getByRole('log').children, (line) => line.textContent);

    expect(lines[1]).toBe('── 2 new ──');
    expect(lines).toHaveLength(4);
    expect(screen.queryByRole('button', { name: /Jump to/u })).toBeNull();
  });

  it('goes when the reader comes back', () => {
    const send = shown(after(freshDesk(), LEFT, arriving('a')));

    send({ type: 'tabAttention', attended: true });

    expect(screen.getByRole('log')).not.toHaveTextContent('new');
  });
});

describe('the jump button', () => {
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
    Reflect.deleteProperty(HTMLElement.prototype, 'offsetTop');
    vi.unstubAllGlobals();
  });

  it('appears once scrolled up, named for the count', () => {
    const send = shown(freshDesk());
    scrollLog(0);

    send(arriving('a'));

    expect(screen.getByRole('button', { name: 'Jump to 1 new post' })).toHaveTextContent(
      '[↓ 1 new]',
    );

    send(arriving('b'));

    expect(screen.getByRole('button', { name: 'Jump to 2 new posts' })).toBeInTheDocument();
  });

  it('is announced politely once, outside the log', () => {
    const send = shown(freshDesk());
    scrollLog(0);
    send(arriving('a'));
    const announcement = screen.getByText('1 new post');

    send(arriving('b'));

    expect(announcement).toHaveTextContent('1 new post');
    expect(screen.queryByText('2 new posts')).toBeNull();
    expect(announcement.parentElement).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByRole('log')).not.toContainElement(announcement);
  });

  it('scrolls to the first new post and goes away', () => {
    const scrollTo = fakeScrolling();
    const send = shown(freshDesk());
    scrollLog(0);
    send(arriving('b', 'a'));

    fireEvent.click(screen.getByRole('button', { name: 'Jump to 2 new posts' }));

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: TARGET_TOP, behavior: 'smooth' });
    expect(screen.queryByRole('button', { name: /Jump to/u })).toBeNull();
  });

  it('does not scroll smoothly for a reader who asked for less motion', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const scrollTo = fakeScrolling();
    const send = shown(freshDesk());

    send(SCROLLED_UP);
    send(arriving('a'));
    send({ type: 'jumpNew', windowId: HOME_ID });

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: TARGET_TOP, behavior: 'auto' });
  });

  it('clears when the reader scrolls to the bottom by hand', () => {
    const send = shown(freshDesk());
    scrollLog(0);
    send(arriving('a'));

    scrollLog(400);

    expect(screen.queryByRole('button', { name: /Jump to/u })).toBeNull();
  });

  it('still goes away on a DOM that cannot scroll', () => {
    const send = shown(freshDesk());
    scrollLog(0);
    send(arriving('a'));

    send({ type: 'jumpNew', windowId: HOME_ID });

    expect(screen.queryByRole('button', { name: /Jump to/u })).toBeNull();
  });
});
