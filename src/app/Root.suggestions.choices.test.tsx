/**
 * Tests for the suggestion list of declared argument choices (WFE-482) in the
 * running shell: `/desktop ` lists the forms each with its description, a row
 * carries its detail as its tooltip, `/mvd 2 ` lists `follow`, and a click completes to a row.
 * The commands migrated in WFE-484 (`/display`, `/focus`, `/swap`, the view
 * commands and `/notifications`) list their words described too. Startup is mocked.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Root } from './Root';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import { capabilitiesOn } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';
import { AppStateProvider } from '../state/StateContext';
import { server } from '../test/server';
import type { WindowRef } from '../windows/model';

vi.mock(import('./startup'), () => ({ runStartup: vi.fn() }));

const ORIGIN = 'https://wired.example';

const ACCOUNT: StoredAccount = {
  key: accountKey(ORIGIN, '1'),
  origin: ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'not-a-real-token',
  refreshToken: null,
  expiresAt: null,
};

/** The home window the tests open. */
const HOME: WindowRef = { kind: 'home', accountKey: ACCOUNT.key, target: null };

/** A session signed in, with one home window open. */
const SEED: readonly AppAction[] = [
  { type: 'accounts', accounts: [ACCOUNT], activeKey: ACCOUNT.key },
  { type: 'windows', action: { type: 'open', ref: HOME, title: 'home' } },
];

/** The action that detects the instance as a Wired carrying {@link flags}. */
function detected(flags: readonly 'emojiReactions'[]): AppAction {
  const capabilities = capabilitiesOn('wired', flags);
  return { type: 'profile', profile: { origin: ORIGIN, title: 'Test', capabilities } };
}

/** The text of every row of the suggestion list. */
function rows(): readonly (string | null)[] {
  return screen.getAllByRole('option').map((option) => option.textContent);
}

/** Render Root over {@link SEED} and then {@link extra}. */
function renderRoot(extra: readonly AppAction[] = []): void {
  render(
    <AppStateProvider initial={[...SEED, ...extra].reduce(appReducer, initialAppState())}>
      <Root />
    </AppStateProvider>,
  );
}

/** The command line. */
function line(): HTMLElement {
  return screen.getByRole('combobox', { name: 'Command line' });
}

/** Shows {@link text} on the command line, as typing it would. */
function type(text: string): void {
  fireEvent.change(line(), { target: { value: text } });
}

describe('the suggestion list of argument choices', () => {
  beforeEach(() => {
    server.use(
      http.get(`${ORIGIN}/api/v1/timelines/home`, () => HttpResponse.json([])),
      http.get(`${ORIGIN}/api/v1/custom_emojis`, () => HttpResponse.json([])),
    );
  });

  it('lists the forms of /desktop with their descriptions', () => {
    renderRoot();

    type('/desktop ');

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toStrictEqual([
      'close — Close a desktop',
      'list — List the desktops',
      'new — Make a new desktop',
      'next — Go to the next desktop',
      'prev — Go to the previous desktop',
      'prune — Close the empty desktops',
    ]);
  });

  it('gives a row its detail as a tooltip', () => {
    renderRoot();

    type('/desktop ');

    expect(screen.getByRole('option', { name: /list/u })).toHaveAttribute(
      'title',
      expect.stringContaining('/desktop list prints one line per desktop'),
    );
  });

  it('lists the keys of /display with their descriptions, and the values of a key', () => {
    renderRoot();

    type('/display ');

    expect(rows()).toStrictEqual([
      'avatars — Show or hide avatars here',
      'density — How posts are drawn here',
      'images — Show or hide inline images here',
      "reset — Clear this window's overrides",
    ]);

    type('/display density ');

    expect(rows()).toStrictEqual([
      'cards — Posts as cards, with avatar and action bar',
      'lines — One line per post, as in IRC',
    ]);
  });

  it('lists the directions of /focus and /swap with their descriptions', () => {
    renderRoot();

    type('/swap ');

    expect(rows()).toStrictEqual([
      'down — Swap with the pane below',
      'left — Swap with the pane on the left',
      'right — Swap with the pane on the right',
      'up — Swap with the pane above',
    ]);

    type('/focus n');

    expect(rows()).toStrictEqual(['next — Focus the next pane']);
  });

  it('lists the views of /vsplit and /float, and move and size after /float', () => {
    renderRoot();

    type('/vsplit ho');

    expect(rows()).toStrictEqual(['home — Your home timeline']);

    type('/float s');

    expect(rows()).toStrictEqual([
      'scheduled — Your scheduled posts',
      'search — Search results',
      'size — Resize the focused float',
    ]);
  });

  it('lists the notification filters, reactions only where the instance has them', () => {
    renderRoot([detected([])]);

    type('/notifications r');

    expect(screen.queryByRole('option')).not.toBeInTheDocument();

    type('/notifications m');

    expect(rows()).toStrictEqual(['mentions — Replies and posts that mention you']);
  });

  it('lists reactions among the notification filters on an instance that has them', () => {
    renderRoot([detected(['emojiReactions'])]);

    type('/notifications r');

    expect(rows()).toStrictEqual(['reactions — People reacting to your posts with emoji']);
  });

  it('lists follow after /mvd and a number, and a click completes to it', () => {
    renderRoot();

    type('/mvd 2 ');
    fireEvent.click(screen.getByRole('option', { name: /follow/u }));

    expect(line()).toHaveValue('/mvd 2 follow ');
  });
});
