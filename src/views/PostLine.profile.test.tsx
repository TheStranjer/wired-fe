/**
 * Tests for the avatar, the display name and the booster of a post card
 * opening profiles (WFE-481): each opens the right account's profile window
 * where the click's modifiers say, with the same placement as the nick.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PostLine } from './PostLine';
import type { StoredAccount } from '../accounts/accountStore';
import { coreReducer, initialAppState } from '../state/appState';
import { DEFAULT_SETTINGS, type Settings } from '../state/settings';
import { AppStateProvider } from '../state/StateContext';
import { status, TEST_DATE } from '../test/fixtures';
import { PLACEMENT_PROBE, PlacementProbe } from '../test/placementProbe';
import { windowId } from '../windows/model';
import type { WindowRef } from '../windows/model';

const ORIGIN = 'https://wired.example';
const ACCOUNT_KEY = `${ORIGIN}#acct-1`;
const AUTHOR = '@lain@wired.example';
const BOOSTER = '@bob@wired.example';

/** The account the home window under test belongs to. */
const ACCOUNT: StoredAccount = {
  key: ACCOUNT_KEY,
  origin: ORIGIN,
  accountId: 'acct-1',
  handle: 'lain@wired.example',
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
};

/** The home window on {@link ACCOUNT}. */
const REF: WindowRef = { kind: 'home', accountKey: ACCOUNT_KEY, target: null };
const HOME = windowId(REF);

/** Lain's post, boosted by bob. */
const BOOST = status('b1', {
  account: {
    id: '2',
    username: 'bob',
    acct: 'bob@wired.example',
    display_name: 'Bob',
    created_at: TEST_DATE,
    note: '',
    url: 'https://wired.example/@bob',
    avatar: 'https://wired.example/bob.png',
    header: 'https://wired.example/banner.png',
    followers_count: 0,
    following_count: 0,
    statuses_count: 0,
  },
  reblog: status('p1'),
});

/** The post's window shown alone in its pane, and {@link BOOST} rendered with the probe beside it. */
function renderBoost(settings: Settings = DEFAULT_SETTINGS): void {
  const signed = coreReducer(initialAppState(settings), {
    type: 'accounts',
    accounts: [ACCOUNT],
    activeKey: ACCOUNT_KEY,
  });
  const state = coreReducer(signed, {
    type: 'windows',
    action: { type: 'open', ref: REF, title: 'home' },
  });
  render(
    <AppStateProvider initial={state}>
      <PostLine lineKey="b1" status={BOOST} windowId={HOME} />
      <PlacementProbe />
    </AppStateProvider>,
  );
}

/** What the probe says about where the windows are. */
function placed(): HTMLElement {
  return screen.getByRole('region', { name: PLACEMENT_PROBE });
}

describe('the author’s avatar and display name on a card', () => {
  it('open the author’s profile in the focused pane on a plain click', () => {
    renderBoost();

    fireEvent.click(screen.getByRole('button', { name: `Open profile of ${AUTHOR}` }));

    expect(placed()).toHaveTextContent(`panes: ${AUTHOR} | floats: -`);
  });

  it('are two buttons, the name’s accessible name holding the visible name', () => {
    renderBoost();

    expect(screen.getByRole('button', { name: `Open profile of ${AUTHOR}` })).toBeVisible();
    expect(screen.getByRole('button', { name: `Open profile of Lain (${AUTHOR})` })).toBeVisible();
  });

  it('open a float on Ctrl+click of the avatar', () => {
    renderBoost();

    fireEvent.click(screen.getByRole('img', { name: `Avatar of ${AUTHOR}` }), { ctrlKey: true });

    expect(placed()).toHaveTextContent(`panes: home | floats: ${AUTHOR}`);
  });

  it('open a float per the profile setting on a plain click', () => {
    renderBoost({ ...DEFAULT_SETTINGS, openInByKind: { profile: 'float' } });

    fireEvent.click(screen.getByText('Lain'));

    expect(placed()).toHaveTextContent(`panes: home | floats: ${AUTHOR}`);
  });

  it('open hidden on a middle click', () => {
    renderBoost();

    fireEvent(
      screen.getByText('Lain'),
      new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }),
    );

    expect(placed()).toHaveTextContent('panes: home | floats: -');
  });
});

describe('the booster on a card', () => {
  it('opens the booster’s profile from their avatar, not the author’s', () => {
    renderBoost();

    fireEvent.click(screen.getByRole('button', { name: `Open profile of ${BOOSTER}` }));

    expect(placed()).toHaveTextContent(`panes: ${BOOSTER} | floats: -`);
  });

  it('opens the booster’s profile in a float from their nick on Ctrl+click', () => {
    renderBoost();

    fireEvent.click(screen.getByRole('button', { name: BOOSTER }), { ctrlKey: true });

    expect(placed()).toHaveTextContent(`panes: home | floats: ${BOOSTER}`);
  });
});
