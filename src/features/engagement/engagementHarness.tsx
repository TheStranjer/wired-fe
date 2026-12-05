/**
 * What the engagement window's tests share: a signed-in account, the window
 * opened on one list and the renderer.
 */
import { render } from '@testing-library/react';
import type { JSX } from 'react';

import { windowKind } from './windowKind';
import { accountKey, type StoredAccount } from '../../accounts/accountStore';
import wired from '../../api/fixtures/engagement/wired.json';
import { WIRED_CAPABILITIES } from '../../capabilities/testCapabilities';
import type { EngagementTab } from '../../lib/engagementTab';
import { type AppState, initialAppState } from '../../state/appState';
import { engagementWindowOpen } from '../../state/engagementWindow';
import { appReducer } from '../../state/reducer';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { activeWindow } from '../../windows/model';

/** The instance. */
export const ORIGIN = 'https://wired.example';
/** The post's API path. */
export const STATUS = `${ORIGIN}/api/v1/statuses/s1`;
/** The reactions path. */
export const REACTIONS = `${ORIGIN}/api/v1/pleroma/statuses/s1/reactions`;

const ACCOUNT: StoredAccount = {
  key: accountKey(ORIGIN, '1'),
  origin: ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
};

/** The first account. */
export const [ALICE] = wired.accounts;
/** A second account. */
export const BOB = {
  ...ALICE,
  id: '32',
  username: 'bob',
  acct: 'bob',
  fqn: null,
  display_name: 'Bob',
};

function openOf(tab: EngagementTab) {
  const subject = { statusId: 's1', accountKey: ACCOUNT.key, label: 'a3', acct: 'alice' };
  return engagementWindowOpen(subject, tab);
}

/** The app with the {@link tab} list open. */
export function opened(tab: EngagementTab, capabilities = WIRED_CAPABILITIES): AppState {
  const signed = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [ACCOUNT],
    activeKey: ACCOUNT.key,
  });
  const known = appReducer(signed, {
    type: 'profile',
    profile: { origin: ORIGIN, title: 'wired', capabilities },
  });
  return appReducer(known, { type: 'windows', action: openOf(tab) });
}

/** The active window drawn as an engagement window, or its title once it is another kind. */
function Active(): JSX.Element {
  const win = activeWindow(useAppState().windows);
  const { Component } = windowKind;
  return win.ref.kind === 'engagement' ? (
    <Component windowId={win.id} />
  ) : (
    <output>{win.title}</output>
  );
}

/** Render the app's active window. */
export function show(state: AppState): void {
  render(
    <AppStateProvider initial={state}>
      <Active />
    </AppStateProvider>,
  );
}
