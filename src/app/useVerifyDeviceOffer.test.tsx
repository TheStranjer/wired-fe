/**
 * Tests that verifying this device is offered when it is needed (WFE-396): an
 * account whose cross-signing becomes `needsVerification` gets its
 * verify-this-device window, a float unless the reader says otherwise; other
 * states, an account without Matrix and the stop of the hook open nothing.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';

import { useVerifyDeviceOffer } from './useVerifyDeviceOffer';
import { setCrossSigningState } from '../matrix/crypto/crossSigningStore';
import { resetOffers } from '../matrix/crypto/offers';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';
import { verifyDeviceWindowOpen } from '../state/verifyDeviceWindow';
import { matrixSetup } from '../test/matrixSession';
import { activeDesktop, focusedWindowId } from '../windows/desktops';
import { STATUS_WINDOW_ID, windowId } from '../windows/model';

/** Mounts the hook over the state of a lain with Matrix. */
function mount() {
  const { deps, key } = matrixSetup();
  const wrapper = (props: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={deps.getState()}>{props.children}</AppStateProvider>
  );
  const view = renderHook(
    () => {
      useVerifyDeviceOffer();
      return { state: useAppState(), dispatch: useAppDispatch() };
    },
    { wrapper },
  );
  return { view, key };
}

/** Makes the cross-signing of {@link accountKey} change to {@link state}. */
function change(accountKey: string, state: 'ready' | 'needsVerification'): void {
  act(() => {
    setCrossSigningState(accountKey, 'unknown');
    setCrossSigningState(accountKey, state);
  });
}

/** The kinds of the windows the hook's state holds. */
function kinds(view: ReturnType<typeof mount>['view']): readonly string[] {
  return view.result.current.state.windows.windows.map((win) => win.ref.kind);
}

describe(useVerifyDeviceOffer, () => {
  beforeEach(() => {
    resetOffers();
  });

  it('opens a float for an account that needs verification', () => {
    const { view, key } = mount();

    change(key, 'needsVerification');

    const { state } = view.result.current;
    const win = state.windows.windows.find((each) => each.ref.kind === 'verifyDevice');

    expect(win?.ref).toStrictEqual({ kind: 'verifyDevice', accountKey: key, target: null });
    expect(activeDesktop(state.layout).floats.map((float) => float.windowId)).toStrictEqual([
      win?.id,
    ]);
  });

  it('opens without taking focus from the window that had it', () => {
    const { view, key } = mount();

    change(key, 'needsVerification');

    expect(focusedWindowId(view.result.current.state.layout)).toBe(STATUS_WINDOW_ID);
    expect(view.result.current.state.windows.activeId).toBe(STATUS_WINDOW_ID);
  });

  it('does not offer again after it was closed, however often it is needed', () => {
    const { view, key } = mount();
    change(key, 'needsVerification');
    const open = verifyDeviceWindowOpen(key);
    act(() => {
      view.result.current.dispatch({
        type: 'windows',
        action: { type: 'close', id: windowId(open.ref) },
      });
    });

    change(key, 'needsVerification');

    expect(kinds(view)).toStrictEqual(['status']);
  });

  it('is still opened focused by /verifysession after it was closed', () => {
    const { view, key } = mount();
    change(key, 'needsVerification');
    const open = verifyDeviceWindowOpen(key);
    act(() => {
      view.result.current.dispatch({
        type: 'windows',
        action: { type: 'close', id: windowId(open.ref) },
      });
      view.result.current.dispatch({ type: 'openPlaced', action: open, placement: 'float' });
    });

    expect(focusedWindowId(view.result.current.state.layout)).toBe(windowId(open.ref));
  });

  it('places the window as the reader chose for it', () => {
    const { view, key } = mount();
    act(() => {
      view.result.current.dispatch({
        type: 'settings',
        settings: { openInByKind: { verifyDevice: 'vsplit' } },
      });
    });

    change(key, 'needsVerification');

    expect(activeDesktop(view.result.current.state.layout).floats).toHaveLength(0);
    expect(kinds(view)).toContain('verifyDevice');
  });

  it('opens nothing for another state', () => {
    const { view, key } = mount();

    change(key, 'ready');

    expect(kinds(view)).toStrictEqual(['status']);
  });

  it('opens nothing for an account that has no Matrix session', () => {
    const { view } = mount();

    change('somebody-else', 'needsVerification');

    expect(kinds(view)).toStrictEqual(['status']);
  });

  it('stops listening when the hook goes', () => {
    const { view, key } = mount();
    view.unmount();

    change(key, 'needsVerification');

    expect(kinds(view)).toStrictEqual(['status']);
  });
});
