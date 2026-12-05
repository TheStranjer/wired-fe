/**
 * Tests for the profile window kind: the definition it self-registers, its
 * topic line the `@<acct>` the window is titled with, and a post handler that
 * posts as the account without entering the timeline; its component shows the account's whois block (fetched over MSW, above)
 * over a log region named for the account and paged from that account's
 * statuses endpoint — first page in, older pages asked for at the top — and
 * an unopened window fetches nothing.
 */
import { render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { accountKey, type StoredAccount } from '../../accounts/accountStore';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { type AppState, coreReducer, initialAppState } from '../../state/appState';
import { AppStateProvider } from '../../state/StateContext';
import { status, TEST_DATE } from '../../test/fixtures';
import { runKindPost } from '../../test/kindPost';
import { server } from '../../test/server';
import { PostActionsProvider } from '../../views/PostActionsContext';
import { activeWindow, windowId } from '../../windows/model';
import type { WindowRef } from '../../windows/model';

const ORIGIN = 'https://wired.example';

/** The signed-in account, and nine's profile window on it. */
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
const WINDOW = windowId(REF);

/** Nine, as both the account endpoint and the posts' author answer. */
const NINE_WIRE = {
  id: '9',
  username: 'nine',
  acct: 'nine@pleroma.example',
  display_name: 'Nine',
  created_at: TEST_DATE,
  note: '<p>not lain</p>',
  url: 'https://pleroma.example/@nine',
  avatar: 'https://pleroma.example/avi.png',
  header: 'https://pleroma.example/banner.png',
  followers_count: 300,
  following_count: 80,
  statuses_count: 120,
};

/** The one post nine's timeline answers with. */
const POST = status('7', { content: '<p>present day</p>', account: NINE_WIRE });

/** The signed-in session with nine's profile window open. */
function opened(): AppState {
  const signed = coreReducer(initialAppState(), {
    type: 'accounts',
    accounts: [ACCOUNT],
    activeKey: ACCOUNT.key,
  });
  return coreReducer(signed, {
    type: 'windows',
    action: { type: 'open', ref: REF, title: '@nine@pleroma.example' },
  });
}

/** Serve the whois pair and nine's statuses. */
function serveProfile(): void {
  server.use(
    http.get(`${ORIGIN}/api/v1/accounts/9`, () => {
      return HttpResponse.json(NINE_WIRE);
    }),
    http.get(`${ORIGIN}/api/v1/accounts/relationships`, () => {
      return HttpResponse.json([{ id: '9', following: true }]);
    }),
    http.get(`${ORIGIN}/api/v1/accounts/9/statuses`, ({ request }) => {
      const url = new URL(request.url);

      expect(url.pathname).toBe('/api/v1/accounts/9/statuses');

      if (url.searchParams.get('pinned') === 'true') {
        return HttpResponse.json([]);
      }

      expect(url.searchParams.get('limit')).toBe('40');

      return HttpResponse.json([POST]);
    }),
  );
}

/** Show the kind's component for the window with {@link id} over {@link state}. */
function renderProfile(state: AppState, id: string): void {
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={state}>
      <Component windowId={id} />
    </AppStateProvider>,
  );
}

describe('the profile window kind', () => {
  it('is the definition for the profile kind, topics @<acct> and takes posts', () => {
    const state = opened();

    expect(windowKind.kind).toBe('profile');
    expect(windowKind.Component).toBeTypeOf('function');
    expect(windowKind.onPost).toBeTypeOf('function');
    expect(windowKind.topic(activeWindow(state.windows), state)).toBe('@nine@pleroma.example');
  });

  it('shows the whois block above a log region named for the account', async () => {
    serveProfile();
    renderProfile(opened(), WINDOW);

    const log = await screen.findByRole('log', { name: '@nine@pleroma.example' });

    await screen.findByText('present day');

    expect(log).toHaveTextContent('present day');
    expect(screen.getByText('Nine (@nine@pleroma.example)')).toBeInTheDocument();
    expect(screen.getByText('not lain')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Show 300 followers of @nine@pleroma.example' })
        .parentElement,
    ).toHaveTextContent('posts 120 · following 80 · followers 300 · joined 2026-11-12');
    expect(screen.getByText('you follow them')).toBeInTheDocument();
  });

  it('runs /followers and /following for the account from its counts', async () => {
    serveProfile();
    const run = vi.fn();
    const { Component } = windowKind;
    render(
      <PostActionsProvider actions={{ linesFor: () => ({}), run }}>
        <AppStateProvider initial={opened()}>
          <Component windowId={WINDOW} />
        </AppStateProvider>
      </PostActionsProvider>,
    );

    (await screen.findByRole('button', { name: /^Show 300 followers/u })).click();
    screen.getByRole('button', { name: /^Show 80 accounts followed/u }).click();

    expect(run.mock.calls).toStrictEqual([
      [{ line: '/followers @nine@pleroma.example', prefill: false }],
      [{ line: '/following @nine@pleroma.example', prefill: false }],
    ]);
  });

  it('runs /listens from its button, where the instance has scrobbles', async () => {
    serveProfile();
    const run = vi.fn();
    const { Component } = windowKind;
    const capabilities = capabilitiesOn('wired', ['scrobbles']);
    const state = coreReducer(opened(), {
      type: 'profile',
      profile: { origin: ORIGIN, title: 'wired', capabilities },
    });
    render(
      <PostActionsProvider actions={{ linesFor: () => ({}), run }}>
        <AppStateProvider initial={state}>
          <Component windowId={WINDOW} />
        </AppStateProvider>
      </PostActionsProvider>,
    );

    (await screen.findByRole('button', { name: /^Show listens of/u })).click();

    expect(run).toHaveBeenCalledWith({ line: '/listens @nine@pleroma.example', prefill: false });
  });

  it('has no listens button without the capability', async () => {
    serveProfile();
    renderProfile(opened(), WINDOW);

    await screen.findByText('not lain');

    expect(screen.queryByRole('button', { name: /^Show listens of/u })).toBeNull();
  });

  it('names an unopened window’s log region plainly and fetches nothing', () => {
    renderProfile(opened(), 'profile:never:opened');

    expect(screen.getByRole('log', { name: 'profile' })).toBeEmptyDOMElement();
  });

  it('posts as its window’s account, not into the buffer, and confirms it', async () => {
    const state = opened();
    const win = activeWindow(state.windows);

    const run = await runKindPost(windowKind, { state, win, origin: ORIGIN }, 'sup');

    expect(run.result).toBeNull();
    expect(run.bodies).toStrictEqual([{ status: 'sup', visibility: 'public', language: 'en' }]);
    expect(run.dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'statuses' }));
    expect(run.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'print', text: 'posted as @lain@wired.example' }),
    );
  });

  it('resolves the API error when the post is refused', async () => {
    const state = opened();
    const win = activeWindow(state.windows);

    const run = await runKindPost(windowKind, { state, win, origin: ORIGIN, refused: true }, 'sup');

    expect(run.result).toBe('HTTP 422: Text is too long');
  });
});
