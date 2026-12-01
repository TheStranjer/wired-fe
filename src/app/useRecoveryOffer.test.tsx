/**
 * Tests that recovery is offered when it can be used (WFE-392): an account
 * whose cross-signing becomes ready and that has no default secret-storage key
 * gets its recovery window, a float unless the reader says otherwise, and one
 * line in the status window; an account that has recovery, a state that is not
 * ready, an account without Matrix, and the stop of the hook open nothing.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useRecoveryOffer } from './useRecoveryOffer';
import { setCrossSigningState } from '../matrix/crypto/crossSigningStore';
import { resetOffers } from '../matrix/crypto/offers';
import { recoveryStatus } from '../matrix/crypto/recovery';
import { recoveryWindowOpen } from '../state/recoveryWindow';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';
import { matrixSetup } from '../test/matrixSession';
import { statusLines } from '../test/streamHarness';
import { activeDesktop, focusedWindowId } from '../windows/desktops';
import { STATUS_WINDOW_ID, windowId } from '../windows/model';

vi.mock(import('../matrix/crypto/recovery'), () => ({ recoveryStatus: vi.fn() }));

/** Mounts the hook over the state of a lain with Matrix. */
function mount() {
  const { deps, key } = matrixSetup();
  const wrapper = (props: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={deps.getState()}>{props.children}</AppStateProvider>
  );
  const view = renderHook(
    () => {
      useRecoveryOffer();
      return { state: useAppState(), dispatch: useAppDispatch() };
    },
    { wrapper },
  );
  return { view, key };
}

/** Makes the cross-signing of {@link accountKey} change to {@link state}, and lets the status call answer. */
async function change(accountKey: string, state: 'ready' | 'needsVerification'): Promise<void> {
  await act(async () => {
    setCrossSigningState(accountKey, 'unknown');
    setCrossSigningState(accountKey, state);
    await Promise.resolve();
  });
}

/** The kinds of the windows the hook's state holds. */
function kinds(view: ReturnType<typeof mount>['view']): readonly string[] {
  return view.result.current.state.windows.windows.map((win) => win.ref.kind);
}

describe(useRecoveryOffer, () => {
  beforeEach(() => {
    resetOffers();
    vi.mocked(recoveryStatus).mockReset().mockResolvedValue({ kind: 'none' });
  });

  it('opens a float for an account that is ready and has no recovery', async () => {
    const { view, key } = mount();

    await change(key, 'ready');

    const { state } = view.result.current;
    const win = state.windows.windows.find((each) => each.ref.kind === 'recovery');

    expect(win?.ref).toStrictEqual({ kind: 'recovery', accountKey: key, target: null });
    expect(activeDesktop(state.layout).floats.map((float) => float.windowId)).toStrictEqual([
      win?.id,
    ]);
    expect(recoveryStatus).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ baseUrl: 'https://wired.example' }),
      '@lain:wired.example',
    );
  });

  it('opens without taking focus from the window that had it', async () => {
    const { view, key } = mount();

    await change(key, 'ready');

    expect(focusedWindowId(view.result.current.state.layout)).toBe(STATUS_WINDOW_ID);
    expect(view.result.current.state.windows.activeId).toBe(STATUS_WINDOW_ID);
  });

  it('does not offer again after Not now, however often it becomes ready', async () => {
    const { view, key } = mount();
    await change(key, 'ready');
    const id = windowId(recoveryWindowOpen(key).ref);
    act(() => {
      view.result.current.dispatch({ type: 'windows', action: { type: 'close', id } });
    });

    await change(key, 'ready');
    await change(key, 'ready');

    expect(kinds(view)).toStrictEqual(['status']);
    expect(statusLines(view.result.current.state)).toHaveLength(1);
  });

  it('is still opened focused by /recovery after it was dismissed', async () => {
    const { view, key } = mount();
    await change(key, 'ready');
    const open = recoveryWindowOpen(key);
    act(() => {
      view.result.current.dispatch({
        type: 'windows',
        action: { type: 'close', id: windowId(open.ref) },
      });
    });

    act(() => {
      view.result.current.dispatch({ type: 'openPlaced', action: open, placement: 'float' });
    });

    expect(focusedWindowId(view.result.current.state.layout)).toBe(windowId(open.ref));
  });

  it('says so in the status window', async () => {
    const { view, key } = mount();

    await change(key, 'ready');

    expect(statusLines(view.result.current.state)).toContain(
      'info: @lain:wired.example has no recovery key yet. The recovery window is open; set it up, or type /recovery later.',
    );
  });

  it('places the window as the reader chose for recovery', async () => {
    const { view, key } = mount();
    act(() => {
      view.result.current.dispatch({
        type: 'settings',
        settings: { openInByKind: { recovery: 'vsplit' } },
      });
    });

    await change(key, 'ready');

    expect(activeDesktop(view.result.current.state.layout).floats).toHaveLength(0);
    expect(kinds(view)).toContain('recovery');
  });

  it.each([
    ['has recovery', { kind: 'exists', keyId: 'abc' }],
    ['cannot be asked', { kind: 'error' }],
  ] as const)('opens nothing for an account that %s', async (_name, status) => {
    vi.mocked(recoveryStatus).mockResolvedValue(status);
    const { view, key } = mount();

    await change(key, 'ready');

    expect(kinds(view)).toStrictEqual(['status']);
    expect(statusLines(view.result.current.state)).toStrictEqual([]);
  });

  it('opens nothing and asks nothing while cross-signing is not ready', async () => {
    const { view, key } = mount();

    await change(key, 'needsVerification');

    expect(kinds(view)).toStrictEqual(['status']);
    expect(recoveryStatus).not.toHaveBeenCalled();
  });

  it('opens nothing for an account that has no Matrix session', async () => {
    const { view } = mount();

    await change('somebody-else', 'ready');

    expect(kinds(view)).toStrictEqual(['status']);
    expect(recoveryStatus).not.toHaveBeenCalled();
  });

  it('stops listening when the hook goes', async () => {
    const { view, key } = mount();
    view.unmount();

    await change(key, 'ready');

    expect(recoveryStatus).not.toHaveBeenCalled();
  });
});
