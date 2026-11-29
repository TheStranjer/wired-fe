/**
 * Tests that an incoming verification request opens its window by itself
 * (WFE-399): a float by default, where the reader's placement says otherwise,
 * with one line in the status window; that a request of another account, and
 * the stop of the hook, open nothing; and that the same request opens one window.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { useVerificationWindows } from './useVerificationWindows';
import { announceIncoming, clearEntries } from '../matrix/crypto/verificationStore';
import { putSession, sessionFor, sessionId } from '../matrix/crypto/verificationTestKit';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';
import { matrixSetup } from '../test/matrixSession';
import { statusLines } from '../test/streamHarness';
import { activeDesktop } from '../windows/desktops';

/** Mounts the hook over the state of a lain with Matrix. */
function mount() {
  const { deps, key } = matrixSetup();
  const wrapper = (props: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={deps.getState()}>{props.children}</AppStateProvider>
  );
  const view = renderHook(
    () => {
      useVerificationWindows();
      return { state: useAppState(), dispatch: useAppDispatch() };
    },
    { wrapper },
  );
  return { view, key };
}

/** Makes the request of {@link accountKey} arrive. */
function arrive(accountKey: string): void {
  act(() => {
    announceIncoming(putSession(accountKey, sessionFor(accountKey)));
  });
}

describe(useVerificationWindows, () => {
  afterEach(() => {
    clearEntries();
  });

  it('opens a float for an incoming request and takes its window to the request', () => {
    const { view, key } = mount();

    arrive(key);

    const { state } = view.result.current;
    const win = state.windows.windows.find((each) => each.ref.kind === 'verification');

    expect(win?.ref).toStrictEqual({
      kind: 'verification',
      accountKey: key,
      target: sessionId(key),
    });
    expect(win?.title).toBe('verify @bob:example.org');
    expect(activeDesktop(state.layout).floats.map((float) => float.windowId)).toStrictEqual([
      win?.id,
    ]);
  });

  it('says so in the status window', () => {
    const { view, key } = mount();

    arrive(key);

    expect(statusLines(view.result.current.state)).toContain(
      'info: @bob:example.org wants to verify a device. The verification window is open.',
    );
  });

  it('places the window as the reader chose for verifications', () => {
    const { view, key } = mount();
    act(() => {
      view.result.current.dispatch({
        type: 'settings',
        settings: { openInByKind: { verification: 'vsplit' } },
      });
    });

    arrive(key);

    const desktop = activeDesktop(view.result.current.state.layout);

    expect(desktop.floats).toHaveLength(0);
  });

  it('opens nothing for a request of an account that has no machine', () => {
    const { view } = mount();

    arrive('somebody-else');

    expect(view.result.current.state.windows.windows.map((win) => win.ref.kind)).toStrictEqual([
      'status',
    ]);
  });

  it('opens one window when the same request is announced twice', () => {
    const { view, key } = mount();

    arrive(key);
    arrive(key);

    const kinds = view.result.current.state.windows.windows.map((win) => win.ref.kind);

    expect(kinds.filter((kind) => kind === 'verification')).toHaveLength(1);
  });

  it('stops listening when the hook goes', () => {
    const { view, key } = mount();
    view.unmount();

    arrive(key);

    expect(view.result.current.state.windows.windows.map((win) => win.ref.kind)).toStrictEqual([
      'status',
    ]);
  });
});
