/**
 * Tests for the suggestion list of declared argument choices (WFE-482) in the
 * running shell: `/desktop ` lists the forms each with its description, a row
 * carries its detail as its tooltip, `/mvd 2 ` lists `follow`, and a click completes to a row.
 * Startup is mocked.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Root } from './Root';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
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

/** Render Root over {@link SEED}. */
function renderRoot(): void {
  render(
    <AppStateProvider initial={SEED.reduce(appReducer, initialAppState())}>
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

  it('lists follow after /mvd and a number, and a click completes to it', () => {
    renderRoot();

    type('/mvd 2 ');
    fireEvent.click(screen.getByRole('option', { name: /follow/u }));

    expect(line()).toHaveValue('/mvd 2 follow ');
  });
});
