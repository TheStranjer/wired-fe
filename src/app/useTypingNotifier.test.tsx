/**
 * Tests for the shell's typing notifications (WFE-376) with fake timers: typing
 * true when a message starts in a focused room window, at most every 20
 * seconds while it goes on, typing false when the line is cleared, focus
 * leaves the window or the shell goes, and nothing for commands or with
 * `matrixSendTyping` off.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useTypingNotifier } from './useTypingNotifier';
import { sendTyping } from '../matrix/typingSend';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';
import { ACCOUNT, ROOM_ID, roomDesk } from '../test/roomWindow';

vi.mock(import('../matrix/typingSend'), () => ({ sendTyping: vi.fn() }));

/** The calls made so far, as `[room id, typing]` pairs. */
function calls(): (readonly [string, boolean])[] {
  return vi
    .mocked(sendTyping)
    .mock.calls.map(([, target, typing]) => [`${target.accountKey} ${target.roomId}`, typing]);
}

const SENT_TRUE = [`${ACCOUNT.key} ${ROOM_ID}`, true] as const;
const SENT_FALSE = [`${ACCOUNT.key} ${ROOM_ID}`, false] as const;

/** Mounts the hook on the room desk, with the line's text taken from the props. */
function mount(initialText: string) {
  const wrapper = (props: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={roomDesk()}>{props.children}</AppStateProvider>
  );
  return renderHook(
    ({ text }: { readonly text: string }) => {
      useTypingNotifier(text);
      return { dispatch: useAppDispatch(), state: useAppState() };
    },
    { wrapper, initialProps: { text: initialText } },
  );
}

describe(useTypingNotifier, () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(sendTyping).mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('says typing true when a message starts, once however many keys follow', () => {
    const view = mount('');

    view.rerender({ text: 'h' });
    view.rerender({ text: 'he' });
    view.rerender({ text: 'hel' });

    expect(calls()).toStrictEqual([SENT_TRUE]);
  });

  it('says typing true again after 20 seconds while typing goes on, not before', () => {
    const view = mount('h');

    vi.advanceTimersByTime(19_000);
    view.rerender({ text: 'he' });
    vi.advanceTimersByTime(1_000);
    view.rerender({ text: 'hel' });

    expect(calls()).toStrictEqual([SENT_TRUE, SENT_TRUE]);
  });

  it('says typing false when the line is cleared or sent', () => {
    const view = mount('hello');

    view.rerender({ text: '' });

    expect(calls()).toStrictEqual([SENT_TRUE, SENT_FALSE]);
  });

  it('says typing false when focus leaves the window', () => {
    const view = mount('hello');
    const status = view.result.current.state.windows.windows[0]?.id ?? '';

    act(() => {
      view.result.current.dispatch({ type: 'windows', action: { type: 'activate', id: status } });
    });

    expect(calls()).toStrictEqual([SENT_TRUE, SENT_FALSE]);
  });

  it('says typing false when the shell goes', () => {
    const view = mount('hello');

    view.unmount();

    expect(calls()).toStrictEqual([SENT_TRUE, SENT_FALSE]);
  });

  it('sends nothing for a command', () => {
    const view = mount('/me waves');

    view.rerender({ text: '/me waves hard' });
    view.rerender({ text: '' });

    expect(calls()).toStrictEqual([]);
  });

  it('sends nothing with matrixSendTyping off, and stops what it had started when it goes off', () => {
    const view = mount('hello');

    act(() => {
      view.result.current.dispatch({ type: 'settings', settings: { matrixSendTyping: false } });
    });
    view.rerender({ text: 'hello again' });

    expect(calls()).toStrictEqual([SENT_TRUE, SENT_FALSE]);

    vi.mocked(sendTyping).mockReset();
    view.rerender({ text: 'hello again, more' });

    expect(calls()).toStrictEqual([]);
  });
});
