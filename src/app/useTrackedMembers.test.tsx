/**
 * Tests for `useTrackedMembers` (WFE-390): each account's rooms go to the
 * tracking step when the Matrix part of the app state changes. The step is a spy.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useTrackedMembers } from './useTrackedMembers';
import { trackMembers } from '../matrix/crypto/tracking';
import { response } from '../matrix/syncEngineFixtures';
import { RefresherProvider } from '../state/RefreshContext';
import { AppStateProvider, useAppDispatch } from '../state/StateContext';
import { matrixSetup } from '../test/matrixSession';

vi.mock(import('../matrix/crypto/tracking'), () => ({
  trackMembers: vi.fn(),
  ensureFullMembers: vi.fn(),
}));

/** Mounts the hook on the state of a lain with Matrix. */
function mount() {
  const { deps, key } = matrixSetup();
  if (deps.refresher === null) {
    throw new Error('no refresher');
  }
  const { refresher } = deps;
  const wrapper = (props: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={deps.getState()}>
      <RefresherProvider refresher={refresher}>{props.children}</RefresherProvider>
    </AppStateProvider>
  );
  const view = renderHook(
    () => {
      useTrackedMembers();
      return useAppDispatch();
    },
    { wrapper },
  );
  return { view, key };
}

describe(useTrackedMembers, () => {
  beforeEach(() => {
    vi.mocked(trackMembers).mockReset().mockResolvedValue(undefined);
  });

  it('hands the rooms of an account to the tracking step after a sync took them in', () => {
    const { view, key } = mount();
    const before = vi.mocked(trackMembers).mock.calls.length;

    act(() => {
      view.result.current({
        type: 'matrixSynced',
        accountKey: key,
        response: response('s1', { rooms: { join: { '!r:x': {} } } }),
      });
    });

    expect(before).toBe(0);
    expect(trackMembers).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      key,
      expect.objectContaining({ size: 1 }),
    );
  });
});
