/**
 * Tests for `useMatrixSession`: the hook gives the account's session, keeps
 * the same object while nothing it depends on changes, and drops it when the
 * account signs out or the instance loses Matrix.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { useMatrixSession } from './session';
import { RefresherProvider } from '../state/RefreshContext';
import { AppStateProvider, useAppDispatch } from '../state/StateContext';
import { IDENTITY, MATRIX_PROFILE, matrixSetup } from '../test/matrixSession';
import { ORIGIN } from '../test/refreshHarness';

/** Mounts the hook on the state of a lain with Matrix; {@link asked} is the key it asks for, lain's when omitted. */
function mount(options: { readonly detected?: boolean; readonly asked?: null } = {}) {
  const { deps, key } = matrixSetup(options.detected ?? true);
  if (deps.refresher === null) {
    throw new Error('no refresher');
  }
  const { refresher } = deps;
  const asked = options.asked === null ? null : key;
  const wrapper = (props: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={deps.getState()}>
      <RefresherProvider refresher={refresher}>{props.children}</RefresherProvider>
    </AppStateProvider>
  );
  const view = renderHook(
    () => ({ session: useMatrixSession(asked), dispatch: useAppDispatch() }),
    { wrapper },
  );
  return { view, key };
}

describe(useMatrixSession, () => {
  it('gives the session of the account', () => {
    const { view, key } = mount();

    expect(view.result.current.session).toMatchObject({
      accountKey: key,
      baseUrl: ORIGIN,
      ...IDENTITY,
    });
  });

  it('keeps the same session while its inputs hold', () => {
    const { view } = mount();
    const first = view.result.current.session;

    view.rerender();

    expect(view.result.current.session).toBe(first);
  });

  it('is null without an account key', () => {
    const { view } = mount({ asked: null });

    expect(view.result.current.session).toBeNull();
  });

  it('is null when the instance is not known to have Matrix', () => {
    const { view } = mount({ detected: false });

    expect(view.result.current.session).toBeNull();
  });

  it('drops the session when the account signs out', () => {
    const { view } = mount();

    act(() => {
      view.result.current.dispatch({ type: 'accounts', accounts: [], activeKey: null });
    });

    expect(view.result.current.session).toBeNull();
  });

  it('gets a session once the capability is detected', () => {
    const { view } = mount({ detected: false });

    act(() => {
      view.result.current.dispatch({ type: 'profile', profile: MATRIX_PROFILE });
    });

    expect(view.result.current.session?.baseUrl).toBe(ORIGIN);
  });
});
