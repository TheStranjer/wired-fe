/**
 * Tests for the follows window: the definition, its rows (display name through
 * the sanitiser, handle, avatar when avatars are on), a click opening the
 * profile, paging older at the top, the hidden message for a 403 and for an
 * empty first page of a counted list, the empty list, and failures.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { accountKey, type StoredAccount } from '../../accounts/accountStore';
import wired from '../../api/fixtures/accountList/wired.json';
import type { FollowList } from '../../lib/followList';
import { type AppState, initialAppState } from '../../state/appState';
import { followsWindowOpen } from '../../state/followsWindow';
import { appReducer } from '../../state/reducer';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { status } from '../../test/fixtures';
import { runKindPost } from '../../test/kindPost';
import { server } from '../../test/server';
import { activeWindow, windowId } from '../../windows/model';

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

const [ALICE] = wired.accounts;
const BOB = {
  ...ALICE,
  id: '32',
  username: 'bob',
  acct: 'bob',
  fqn: null,
  display_name: '',
  emojis: [{ shortcode: 'blob', url: 'https://x.example/b.png', static_url: '' }],
};
const NINE = { ...status('s').account, id: '9', acct: 'nine', fqn: null };

function openOf(which: FollowList) {
  return followsWindowOpen({ id: '9', handle: 'nine@wired.example' }, ACCOUNT.key, which);
}

function opened(which: FollowList, avatars = true): AppState {
  const signed = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [ACCOUNT],
    activeKey: ACCOUNT.key,
  });
  const settled = appReducer(signed, { type: 'settings', settings: { avatars } });
  return appReducer(settled, { type: 'windows', action: openOf(which) });
}

/** The title of the active window, which the tests watch for the profile opening. */
function Active(): JSX.Element {
  return <output>{activeWindow(useAppState().windows).title}</output>;
}

function show(which: FollowList, avatars = true): void {
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={opened(which, avatars)}>
      <Component windowId={windowId(openOf(which).ref)} />
      <Active />
    </AppStateProvider>,
  );
}

/** Serve nine, counting {@link count} on both lists. */
function serveOwner(count: number): void {
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/9`, () => {
      return HttpResponse.json({ ...NINE, followers_count: count, following_count: count });
    }),
  );
}

function serveList(which: FollowList, accounts: readonly unknown[], statusCode = 200): void {
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/9/${which}`, () => {
      return HttpResponse.json(accounts, { status: statusCode });
    }),
  );
}

describe('the follows window kind', () => {
  it('is the definition for the follows kind, titled and posting as its account', async () => {
    const state = opened('followers');
    const win = activeWindow(state.windows);

    const run = await runKindPost(windowKind, { state, win, origin: ORIGIN }, 'sup');

    expect(windowKind.kind).toBe('follows');
    expect(windowKind.topic(win, state)).toBe('followers · @nine@wired.example');
    expect(run.result).toBeNull();
  });

  it('lists the accounts and opens a profile on a click', async () => {
    serveList('followers', [ALICE, BOB]);
    show('followers');

    const row = await screen.findByRole('button', { name: /Alice/u });

    expect(row).toHaveTextContent('Alice@alice@wired.example');
    expect(screen.getByRole('button', { name: /@bob@wired\.example/u })).toHaveTextContent('bob');
    expect(screen.getByRole('img', { name: /@alice@wired\.example/u })).toBeInTheDocument();
    expect(
      screen.getByRole('log', { name: 'followers · @nine@wired.example' }),
    ).toBeInTheDocument();

    fireEvent.click(row);

    expect(screen.getByRole('status')).toHaveTextContent('@alice');
  });

  it('opens a profile in the background on a middle click, and shows no avatars when off', async () => {
    serveList('following', [ALICE]);
    show('following', false);

    const row = await screen.findByRole('button', { name: /Alice/u });
    fireEvent(row, new MouseEvent('auxclick', { bubbles: true, button: 1 }));

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('following · @nine@wired.example');
  });

  it('pages older by the Link cursor when the top is reached', async () => {
    server.use(
      http.get(`${ORIGIN}/api/v1/accounts/9/followers`, ({ request }) => {
        const url = new URL(request.url);

        expect(url.searchParams.get('limit')).toBe('40');

        if (url.searchParams.get('max_id') === '7001') {
          return HttpResponse.json([BOB]);
        }
        return HttpResponse.json([ALICE], { headers: { Link: wired.link } });
      }),
    );
    show('followers');
    await screen.findByRole('button', { name: /Alice/u });

    fireEvent.scroll(screen.getByRole('log'));

    await screen.findByRole('button', { name: /@bob@wired\.example/u });
    const rows = screen.getAllByRole('button');

    expect(rows[0]).toHaveTextContent('@bob@wired.example');
    expect(rows[1]).toHaveTextContent('@alice@wired.example');
  });

  it.each(['followers', 'following'] as const)('says a 403 on %s hides the list', async (which) => {
    serveList(which, [], 403);
    serveOwner(0);
    show(which);

    const notice = await screen.findByText('@nine@wired.example hides this list.');

    expect(notice).toBeInTheDocument();
  });

  it.each(['followers', 'following'] as const)(
    'says an empty first page of counted %s is hidden',
    async (which) => {
      serveList(which, []);
      serveOwner(3);
      show(which);

      const notice = await screen.findByText('@nine@wired.example hides this list.');

      expect(notice).toBeInTheDocument();
    },
  );

  it.each([
    ['followers', 'No followers.'],
    ['following', 'Not following anyone.'],
  ] as const)('says there is nobody in empty %s', async (which, words) => {
    serveList(which, []);
    serveOwner(0);
    show(which);

    const notice = await screen.findByText(words);

    expect(notice).toBeInTheDocument();
  });

  it('prints a failure of the list', async () => {
    serveList('followers', [], 500);
    show('followers');

    const line = await screen.findByText(/HTTP 500/u);

    expect(line).toBeInTheDocument();
  });

  it('prints a failure to read the account of an empty list', async () => {
    serveList('followers', []);
    server.use(
      http.get(`${ORIGIN}/api/v1/accounts/9`, () => {
        return HttpResponse.json({ error: 'gone' }, { status: 404 });
      }),
    );
    show('followers');

    const line = await screen.findByText(/HTTP 404/u);

    expect(line).toBeInTheDocument();
  });

  it('names a window that is not open plainly', () => {
    const { Component } = windowKind;
    render(
      <AppStateProvider initial={initialAppState()}>
        <Component windowId="follows:never:opened" />
      </AppStateProvider>,
    );

    expect(screen.getByRole('log', { name: 'follow list' })).toBeEmptyDOMElement();
  });
});
