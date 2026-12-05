/**
 * What the profile tab tests share (WFE-459): lain's session with nine's
 * profile window, nine's endpoints recording each statuses query, and a screen
 * with the window's component beside buttons that switch its tab and ask it to
 * catch up, and a line telling how far the window's first page has come.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { ComponentType, JSX } from 'react';

import { CatchUpButton } from './catchUp';
import { status, TEST_DATE } from './fixtures';
import { server } from './server';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import { PROFILE_TABS, type ProfileTab } from '../lib/profileTab';
import { initialAppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';
import { bufferFor } from '../state/selectors';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';
import { type WindowRef, windowId } from '../windows/model';

const ORIGIN = 'https://wired.example';
const ACCOUNT: StoredAccount = {
  key: accountKey(ORIGIN, '1'),
  origin: ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
};
const REF: WindowRef = { kind: 'profile', accountKey: ACCOUNT.key, target: '9' };

/** Nine's profile window. */
export const NINE_WINDOW = windowId(REF);

/** The post nine has pinned. */
export const PINNED = status('1', { content: '<p>pinned post</p>' });
/** A post nine has not pinned. */
export const PLAIN = status('2', { content: '<p>plain post</p>' });

/** The query of one statuses request. */
type Query = Readonly<Record<string, string>>;

/** The query for the pinned footer. */
export const PINS: Query = { pinned: 'true' };
/** The Posts tab's page query. */
export const POSTS: Query = { limit: '40', exclude_replies: 'true' };
/** The Posts & replies tab's page query. */
export const REPLIES: Query = { limit: '40' };
/** The Media tab's page query. */
export const MEDIA: Query = { limit: '40', only_media: 'true' };

const NINE_WIRE = {
  id: '9',
  username: 'nine',
  acct: 'nine',
  display_name: 'Nine',
  created_at: TEST_DATE,
  note: '',
  url: `${ORIGIN}/@nine`,
  avatar: `${ORIGIN}/avi.png`,
  header: `${ORIGIN}/banner.png`,
  followers_count: 0,
  following_count: 0,
  statuses_count: 0,
};

/** Serve nine, answering each statuses query with {@link answer}; the queries asked, in order. */
export function serveNine(answer: (query: Query) => Response | Promise<Response>): Query[] {
  const asked: Query[] = [];
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/9`, () => HttpResponse.json(NINE_WIRE)),
    http.get(`${ORIGIN}/api/v1/accounts/relationships`, () => HttpResponse.json([])),
    http.get(`${ORIGIN}/api/v1/accounts/9/statuses`, async ({ request }) => {
      const query = Object.fromEntries(new URL(request.url).searchParams);
      asked.push(query);
      return await answer(query);
    }),
  );
  return asked;
}

/** One pinned post, which the list holds too, above one plain post. */
export function usual(query: Query): Response {
  return HttpResponse.json(query['pinned'] === 'true' ? [PINNED] : [PLAIN, PINNED]);
}

/** A button per tab, setting it the way `/whois <tab>` does. */
function TabButtons(): JSX.Element {
  const dispatch = useAppDispatch();
  return (
    <>
      {PROFILE_TABS.map((tab) => (
        <button
          key={tab}
          onClick={() => {
            dispatch({ type: 'windows', action: { type: 'setTab', id: NINE_WINDOW, tab } });
          }}
          type="button"
        >
          to {tab}
        </button>
      ))}
    </>
  );
}

/**
 * The window's load, as `load loaded` and the like: an ask to catch up is
 * dropped until the first page is in, so a test waits for this before asking.
 */
function LoadLine(): JSX.Element {
  return <p>load {bufferFor(useAppState(), NINE_WINDOW).load}</p>;
}

/** What {@link showNine} shows besides the window's component. */
type Shown = { readonly tab?: ProfileTab; readonly extra?: readonly AppAction[] };

/** Show nine's profile window, drawn by {@link Component}, after any extra actions. */
export function showNine(
  Component: ComponentType<{ readonly windowId: string }>,
  { tab = 'posts', extra = [] }: Shown = {},
): void {
  const actions: readonly AppAction[] = [
    { type: 'accounts', accounts: [ACCOUNT], activeKey: ACCOUNT.key },
    { type: 'windows', action: { type: 'open', ref: REF, title: '@nine', tab } },
    ...extra,
  ];
  render(
    <AppStateProvider initial={actions.reduce(appReducer, initialAppState())}>
      <Component windowId={NINE_WINDOW} />
      <TabButtons />
      <CatchUpButton windowId={NINE_WINDOW} />
      <LoadLine />
    </AppStateProvider>,
  );
}

/** Press the button named {@link name}. */
export function press(name: string): void {
  fireEvent.click(screen.getByRole('button', { name }));
}
