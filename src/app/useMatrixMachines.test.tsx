/**
 * Tests for the hook that starts a machine per Matrix account: nothing before
 * the session is ready or for an account without Matrix, one status line when
 * a machine opens, is held by another tab or fails, and a machine stopped when
 * its account signs out or the page goes. The owner of the machines is faked.
 */
import { act, renderHook } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useMatrixMachines } from './useMatrixMachines';
import { startBackup } from '../matrix/crypto/backupTrigger';
import { startCrossSigningLines } from '../matrix/crypto/crossSigningTrigger';
import { startMachine, startedKeys, stopMachine } from '../matrix/crypto/machineOwner';
import { triggerOutgoing } from '../matrix/crypto/outgoingTrigger';
import { startRestore } from '../matrix/crypto/restoreTrigger';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';
import { IDENTITY, matrixSetup } from '../test/matrixSession';
import { statusLines } from '../test/streamHarness';

vi.mock(import('../matrix/crypto/machineOwner'), () => ({
  startMachine: vi.fn(),
  startedKeys: vi.fn(),
  stopMachine: vi.fn(),
  forgetCryptoStore: vi.fn(),
  machineFor: vi.fn(),
  machineStateFor: vi.fn(),
}));

vi.mock(import('../matrix/crypto/outgoingTrigger'), () => ({ triggerOutgoing: vi.fn() }));
vi.mock(import('../matrix/crypto/backupTrigger'), () => ({ startBackup: vi.fn() }));
vi.mock(import('../matrix/crypto/restoreTrigger'), () => ({ startRestore: vi.fn() }));
vi.mock(import('../matrix/crypto/crossSigningTrigger'), () => ({
  ensureCrossSigning: vi.fn(),
  startCrossSigningLines: vi.fn(),
}));

/** The listener the hook gave the owner for the account's machine. */
function listener(): (state: 'open' | 'lockedElsewhere' | 'failed') => void {
  const call = vi.mocked(startMachine).mock.calls[0];
  if (call === undefined) {
    throw new Error('no machine started');
  }
  return call[1];
}

/** Mounts the hook over the state of a lain with Matrix; {@link detected} says whether her instance serves it. */
function mount(ready: boolean, detected = true) {
  const { deps, key } = matrixSetup(detected);
  const wrapper = (props: { readonly children: ReactNode }): JSX.Element => (
    <AppStateProvider initial={deps.getState()}>{props.children}</AppStateProvider>
  );
  const view = renderHook(
    ({ on }: { readonly on: boolean }) => {
      useMatrixMachines(on);
      return { state: useAppState(), dispatch: useAppDispatch() };
    },
    { wrapper, initialProps: { on: ready } },
  );
  return { view, key };
}

describe(useMatrixMachines, () => {
  beforeEach(() => {
    vi.mocked(startMachine).mockReset();
    vi.mocked(triggerOutgoing).mockReset();
    vi.mocked(stopMachine).mockReset();
    vi.mocked(startedKeys).mockReset();
    vi.mocked(startedKeys).mockReturnValue([]);
  });

  it('starts nothing before the session is ready', () => {
    mount(false);

    expect(startMachine).not.toHaveBeenCalled();
  });

  it('starts nothing for an account whose instance has lost Matrix', () => {
    mount(true, false);

    expect(startMachine).not.toHaveBeenCalled();
  });

  it('starts the machine of the account once ready', () => {
    const { view, key } = mount(false);

    view.rerender({ on: true });

    expect(startMachine).toHaveBeenCalledExactlyOnceWith(
      { accountKey: key, ...IDENTITY },
      expect.any(Function),
    );
  });

  it('says that encryption is on when the machine opens', () => {
    const { view } = mount(true);

    act(() => {
      listener()('open');
    });

    expect(statusLines(view.result.current.state)).toStrictEqual([
      'info: Encryption is on for @lain@wired.example',
    ]);
  });

  it('sends the requests of a machine that opens, and of no other state', () => {
    const { key } = mount(true);

    act(() => {
      listener()('lockedElsewhere');
      listener()('failed');
    });

    expect(triggerOutgoing).not.toHaveBeenCalled();

    act(() => {
      listener()('open');
    });

    expect(triggerOutgoing).toHaveBeenCalledExactlyOnceWith(expect.anything(), key);
  });

  it('says that encryption is active in another tab when it is', () => {
    const { view } = mount(true);

    act(() => {
      listener()('lockedElsewhere');
    });

    expect(statusLines(view.result.current.state)).toStrictEqual([
      'warn: Encryption is active in another tab',
    ]);
  });

  it('says so when the machine will not open', () => {
    const { view } = mount(true);

    act(() => {
      listener()('failed');
    });

    expect(statusLines(view.result.current.state)).toStrictEqual([
      'warn: Encryption could not start for @lain@wired.example',
    ]);
  });

  it('says the cross-signing changes while mounted, and stops when the page goes', () => {
    const stop = vi.fn();
    vi.mocked(startCrossSigningLines).mockReset().mockReturnValue(stop);

    const { view } = mount(true);

    expect(startCrossSigningLines).toHaveBeenCalledExactlyOnceWith(expect.anything());
    expect(stop).not.toHaveBeenCalled();

    view.unmount();

    expect(stop).toHaveBeenCalledExactlyOnceWith();
  });

  it('stops the machine of an account that signs out', () => {
    const { view, key } = mount(true);
    vi.mocked(startedKeys).mockReturnValue([key]);

    act(() => {
      view.result.current.dispatch({ type: 'accounts', accounts: [], activeKey: null });
    });

    expect(stopMachine).toHaveBeenCalledExactlyOnceWith(key);
  });

  it('stops every machine when the page goes', () => {
    const { view } = mount(true);
    vi.mocked(startedKeys).mockReturnValue(['a', 'b']);

    view.unmount();

    expect(vi.mocked(stopMachine).mock.calls.map(([key]) => key)).toStrictEqual(['a', 'b']);
  });

  it('runs the key backup uploads while mounted, and stops them when the page goes', () => {
    const stop = vi.fn();
    vi.mocked(startBackup).mockReset().mockReturnValue(stop);

    const { view } = mount(true);

    expect(startBackup).toHaveBeenCalledExactlyOnceWith(expect.anything());
    expect(stop).not.toHaveBeenCalled();

    view.unmount();

    expect(stop).toHaveBeenCalledExactlyOnceWith();
  });

  it('runs the key restores while mounted, and stops them when the page goes', () => {
    const stop = vi.fn();
    vi.mocked(startRestore).mockReset().mockReturnValue(stop);

    const { view } = mount(true);

    expect(startRestore).toHaveBeenCalledExactlyOnceWith(expect.anything());
    expect(stop).not.toHaveBeenCalled();

    view.unmount();

    expect(stop).toHaveBeenCalledExactlyOnceWith();
  });
});
