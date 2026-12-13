/**
 * Tests for the Connected reason line on a post (decision 28): drawn in a
 * `connected` window, as a card and as an IRC line, and nowhere else.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LineView } from './LineView';
import { accountWindowOpen } from '../state/accountWindow';
import { homeWindowOpen } from '../state/homeWindow';
import { appReducer } from '../state/reducer';
import { bufferFor } from '../state/selectors';
import type { Density } from '../state/settings';
import { AppStateProvider } from '../state/StateContext';
import { LAIN, signedInBoth } from '../test/bookmarkDesk';
import { status } from '../test/fixtures';
import { windowId } from '../windows/model';

const CONNECTED = accountWindowOpen('connected', LAIN, LAIN.key);
const HOME = homeWindowOpen(LAIN, LAIN.key);
const LINE = '> you follow them · 3 people you follow interacted';

/** A post Wired sent with two reasons. */
const PICKED = status('1', {
  content: '<p>picked for you</p>',
  wired: {
    connected: {
      reasons: [{ kind: 'followed' }, { kind: 'social_proof', count: 3 }],
    },
  },
});

/** A post that came without reasons. */
const PLAIN = status('2', { content: '<p>just a post</p>' });

/** Render the post lines of the window {@link open} makes, holding {@link post}. */
function show(open: typeof CONNECTED, post: typeof PICKED, density: Density): void {
  const id = windowId(open.ref);
  const set = appReducer(signedInBoth(), { type: 'settings', settings: { density } });
  const opened = appReducer(set, { type: 'windows', action: open });
  const state = appReducer(opened, {
    type: 'statuses',
    windowId: id,
    statuses: [post],
    where: 'newer',
  });
  render(
    <AppStateProvider initial={state}>
      {bufferFor(state, id).lines.map((line) => (
        <LineView key={line.key} line={line} windowId={id} />
      ))}
    </AppStateProvider>,
  );
}

describe('the reason line of a post', () => {
  it.each<Density>(['cards', 'lines'])('says why a connected post is there, in %s', (density) => {
    show(CONNECTED, PICKED, density);

    expect(screen.getByText(LINE)).toBeInTheDocument();
    expect(screen.getByText('picked for you')).toBeInTheDocument();
  });

  it.each<Density>(['cards', 'lines'])('is absent from the home window, in %s', (density) => {
    show(HOME, PICKED, density);

    expect(screen.getByText('picked for you')).toBeInTheDocument();
    expect(screen.queryByText(LINE)).toBeNull();
  });

  it('is absent from a connected post without reasons', () => {
    show(CONNECTED, PLAIN, 'cards');

    expect(screen.getByText('just a post')).toBeInTheDocument();
    expect(screen.queryByText(/^> /u)).toBeNull();
  });
});
