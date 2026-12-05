/**
 * The start menu's Scrobble row: there only while the posting account's
 * instance takes listens, running `/scrobble` as a float.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StartMenu } from './StartMenu';
import type { Capabilities } from '../capabilities/capabilities';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import type { AppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';
import { AppStateProvider } from '../state/StateContext';
import { accountOn, signedInOn } from '../test/backendSessions';
import { scrobbleState } from '../test/scrobble';
import type { PostActionLine } from '../ui/postActionTypes';
import { PostActionsProvider } from '../views/PostActionsContext';

/** Draw the open menu over {@link state} and answer the spy its rows run through. */
function show(state: AppState): (line: PostActionLine) => void {
  const run = vi.fn<(line: PostActionLine) => void>();
  render(
    <AppStateProvider initial={appReducer(state, { type: 'startMenu', open: true })}>
      <PostActionsProvider actions={{ linesFor: () => ({}), run }}>
        <StartMenu />
      </PostActionsProvider>
    </AppStateProvider>,
  );
  return run;
}

/** The Scrobble row, if it is there. */
function row(): HTMLElement | null {
  return screen.queryByRole('button', { name: 'Scrobble' });
}

/** Press the Scrobble row. */
function press(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Scrobble' }));
}

/** A Mastodon account signed in as the active one, over the Wired listener's open window. */
function activeElsewhere(capabilities: Capabilities): readonly AppAction[] {
  const other = accountOn('https://mastodon.test', 'alice@mastodon.test');
  const [, profile] = signedInOn(other, capabilities);
  const listener = scrobbleState(WIRED_CAPABILITIES).accounts;
  return [
    { type: 'accounts', accounts: [...listener, other], activeKey: other.key },
    ...(profile === undefined ? [] : [profile]),
  ];
}

describe('the start menu’s Scrobble row', () => {
  it('runs /scrobble as a float', () => {
    const run = show(scrobbleState(WIRED_CAPABILITIES));

    press();

    expect(run).toHaveBeenCalledExactlyOnceWith({ line: '/scrobble --in float', prefill: false });
  });

  it('goes through /as when the active account’s server takes no listens', () => {
    const state = activeElsewhere(MASTODON_CAPABILITIES).reduce(
      appReducer,
      scrobbleState(WIRED_CAPABILITIES),
    );
    const run = show(state);

    press();

    expect(run).toHaveBeenCalledExactlyOnceWith({
      line: '/as @lain@wired.example /scrobble --in float',
      prefill: false,
    });
  });

  it.each([
    ['takes no listens', MASTODON_CAPABILITIES],
    ['is not known', null],
  ])('is absent when the posting account’s server %s', (_why, capabilities) => {
    show(scrobbleState(capabilities));

    expect(row()).not.toBeInTheDocument();
  });

  it('is absent while signed out', () => {
    show({ ...scrobbleState(WIRED_CAPABILITIES), accounts: [], activeAccountKey: null });

    expect(row()).not.toBeInTheDocument();
  });
});
