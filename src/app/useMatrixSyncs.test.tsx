/**
 * Tests for `useMatrixSyncs`: a loop starts for an account with a Matrix
 * session, is not started twice, and is stopped when the account signs out,
 * expires, or the shell unmounts. The loop itself is replaced by a spy.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useMatrixSyncs } from './useMatrixSyncs';
import { startSync } from '../matrix/syncEngine';
import { response } from '../matrix/syncEngineFixtures';
import { RefresherProvider } from '../state/RefreshContext';
import { AppStateProvider, useAppDispatch } from '../state/StateContext';
import { matrixSetup } from '../test/matrixSession';

vi.mock(import('../matrix/syncEngine'), () => ({ startSync: vi.fn() }));

const stop = vi.fn();

/** Mounts the hook on the state of a lain with Matrix; the instance is detected unless {@link detected} says not. */
function mount(detected = true) {
  const { deps, key } = matrixSetup(detected);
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
      useMatrixSyncs();
      return useAppDispatch();
    },
    { wrapper },
  );
  return { view, key };
}

describe(useMatrixSyncs, () => {
  beforeEach(() => {
    vi.mocked(startSync).mockReset().mockReturnValue(stop);
    stop.mockReset();
  });

  it('starts one loop for the account, with its session', () => {
    const { view, key } = mount();

    view.rerender();

    expect(startSync).toHaveBeenCalledTimes(1);
    expect(vi.mocked(startSync).mock.calls[0]?.[0]).toMatchObject({ accountKey: key });
  });

  it('lets the loop read the rooms the app state holds for the account, none at first', () => {
    const { view, key } = mount();
    const given = vi.mocked(startSync).mock.calls[0]?.[2];

    expect(given?.rooms?.().size).toBe(0);

    act(() => {
      view.result.current({
        type: 'matrixSynced',
        accountKey: key,
        response: response('s1', {
          rooms: { join: { '!room:wired.example': {} } },
        }),
      });
    });

    expect([...(given?.rooms?.().keys() ?? [])]).toStrictEqual(['!room:wired.example']);
  });

  it('lets the loop decrypt a response, which stays as it is while no machine is open', async () => {
    const { key } = mount();
    const given = vi.mocked(startSync).mock.calls[0]?.[2];
    const synced = response('s1');

    await expect(given?.decrypt?.(key, synced)).resolves.toBe(synced);
  });

  it('starts none while the instance is not known to have Matrix', () => {
    mount(false);

    expect(startSync).not.toHaveBeenCalled();
  });

  it('stops the loop when the account signs out', () => {
    const { view } = mount();

    act(() => {
      view.result.current({ type: 'accounts', accounts: [], activeKey: null });
    });

    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('stops the loop when the account expires', () => {
    const { view, key } = mount();

    act(() => {
      view.result.current({ type: 'accountExpired', accountKey: key });
    });

    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('stops the loop when the shell unmounts', () => {
    const { view } = mount();

    view.unmount();

    expect(stop).toHaveBeenCalledTimes(1);
  });
});
