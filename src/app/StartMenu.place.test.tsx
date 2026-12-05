/**
 * The start menu's Go to reading place row: there only while the focused
 * window's account keeps a home marker, running `/place go`.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StartMenu } from './StartMenu';
import type { FeatureFlag } from '../capabilities/capabilities';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';
import { AppStateProvider } from '../state/StateContext';
import { accountOn, signedInOn } from '../test/backendSessions';
import type { PostActionLine } from '../ui/postActionTypes';
import { PostActionsProvider } from '../views/PostActionsContext';

const ACCOUNT = accountOn('https://wired.example', 'lain');

/** Draw the open menu signed in on an instance with `flags`. */
function show(flags: readonly FeatureFlag[]): (line: PostActionLine) => void {
  const run = vi.fn<(line: PostActionLine) => void>();
  const actions: readonly AppAction[] = [
    ...signedInOn(ACCOUNT, capabilitiesOn('wired', flags)),
    { type: 'startMenu', open: true },
  ];
  render(
    <AppStateProvider initial={actions.reduce(appReducer, initialAppState())}>
      <PostActionsProvider actions={{ linesFor: () => ({}), run }}>
        <StartMenu />
      </PostActionsProvider>
    </AppStateProvider>,
  );
  return run;
}

describe('the start menu’s Go to reading place row', () => {
  it('runs /place go', () => {
    const run = show(['homeMarker']);

    fireEvent.click(screen.getByRole('button', { name: 'Go to reading place' }));

    expect(run).toHaveBeenCalledExactlyOnceWith({ line: '/place go', prefill: false });
  });

  it('is not there without a home marker', () => {
    show([]);

    expect(screen.queryByRole('button', { name: 'Go to reading place' })).not.toBeInTheDocument();
  });
});
