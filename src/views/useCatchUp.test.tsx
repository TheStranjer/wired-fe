/**
 * Tests for how a loader hears the asks to catch up (decision 21): asks made
 * before it showed a window are not its to answer, and the targeted windows
 * with no target or no account ask nothing.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { useState, type JSX } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { type CatchUpRun, useCatchUp } from './useCatchUp';
import { type OneShotRun, useOneShotCatchUp } from './useOneShotLoad';
import type { AppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { AppStateProvider } from '../state/StateContext';
import { CatchUpButton } from '../test/catchUp';
import { status } from '../test/fixtures';
import {
  THREAD_NO_TARGET,
  THREAD_WINDOW,
  threadState,
  unsigned,
  withTargetless,
} from '../test/threadWindow';

/** {@link state} with a post in window `windowId`, loaded. */
function filled(state: AppState, windowId: string): AppState {
  const posted = appReducer(state, {
    type: 'statuses',
    windowId,
    statuses: [status('1')],
    where: 'newer',
  });
  return appReducer(posted, { type: 'load', windowId, load: 'loaded' });
}

/** One pane hearing one window's asks, then another's. */
function Pane(props: { readonly run: CatchUpRun }): JSX.Element {
  const [windowId, setWindowId] = useState(THREAD_WINDOW);
  useCatchUp(windowId, props.run);
  return (
    <button
      onClick={() => {
        setWindowId(THREAD_NO_TARGET);
      }}
      type="button"
    >
      switch
    </button>
  );
}

/** A targeted window's catch-up and the button asking for it. */
function Loader(props: { readonly windowId: string; readonly run: OneShotRun }): JSX.Element {
  useOneShotCatchUp(props.windowId, props.run);
  return <CatchUpButton windowId={props.windowId} />;
}

/** A run that only records that it was asked. */
function fakeRun() {
  return vi.fn(async () => {
    await Promise.resolve();
  });
}

describe(useCatchUp, () => {
  it('leaves alone what was asked of a window before this loader showed it', () => {
    const run = fakeRun();
    const asked = appReducer(filled(withTargetless(threadState()), THREAD_NO_TARGET), {
      type: 'catchUp',
      windowId: THREAD_NO_TARGET,
    });
    render(
      <AppStateProvider initial={asked}>
        <Pane run={run} />
      </AppStateProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'switch' }));

    expect(run).not.toHaveBeenCalled();
  });
});

describe(useOneShotCatchUp, () => {
  it.each([
    ['no target', filled(withTargetless(threadState()), THREAD_NO_TARGET), THREAD_NO_TARGET],
    ['no account', unsigned(filled(threadState(), THREAD_WINDOW)), THREAD_WINDOW],
  ])('asks nothing of a window with %s', (_name, state, windowId) => {
    const run = fakeRun();
    render(
      <AppStateProvider initial={state}>
        <Loader run={run} windowId={windowId} />
      </AppStateProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'catch up' }));

    expect(run).not.toHaveBeenCalled();
  });
});
