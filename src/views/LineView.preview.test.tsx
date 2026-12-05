/**
 * Tests for a status's link preview reaching its line (decision 15): a card
 * draws it, from the boosted original for a boost, and an IRC line does not.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LineView } from './LineView';
import type { Status } from '../api/schemas/status';
import { coreReducer, initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { bufferFor } from '../state/selectors';
import { DEFAULT_SETTINGS, type Density } from '../state/settings';
import { AppStateProvider } from '../state/StateContext';
import { status } from '../test/fixtures';
import { windowId } from '../windows/model';
import type { WindowRef } from '../windows/model';

const REF: WindowRef = { kind: 'home', accountKey: null, target: null };
const HOME = windowId(REF);
const NAME = 'Link: Layer 07, nxt';
const CARD = { url: 'https://nxt.example/layer07', title: 'Layer 07', provider_name: 'nxt' };

/** Render the one line of a window showing `post` at `density`. */
function renderPost(post: Status, density: Density): void {
  const opened = coreReducer(initialAppState({ ...DEFAULT_SETTINGS, density }), {
    type: 'windows',
    action: { type: 'open', ref: REF, title: 'home' },
  });
  const state = appReducer(opened, {
    type: 'statuses',
    windowId: HOME,
    statuses: [post],
    where: 'newer',
  });
  render(
    <AppStateProvider initial={state}>
      {bufferFor(state, HOME).lines.map((line) => (
        <LineView key={line.key} line={line} windowId={HOME} />
      ))}
    </AppStateProvider>,
  );
}

describe('the link preview of a line', () => {
  it('shows on a card', () => {
    renderPost(status('linked', { card: CARD }), 'cards');

    expect(screen.getByRole('link', { name: NAME })).toHaveAttribute('href', CARD.url);
  });

  it('comes from the boosted original', () => {
    renderPost(status('boost', { reblog: { ...status('linked'), card: CARD } }), 'cards');

    expect(screen.getByRole('link', { name: NAME })).toBeVisible();
  });

  it('is absent from an IRC line', () => {
    renderPost(status('linked', { card: CARD }), 'lines');

    expect(screen.getByRole('article')).toBeVisible();
    expect(screen.queryByRole('link', { name: NAME })).toBeNull();
  });
});
