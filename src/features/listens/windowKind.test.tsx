/**
 * Tests for the listens window (decision 23): the definition, its lines newest
 * at the bottom, paging older at the top, catching up, the empty history,
 * failures, and a 404 dropping the `scrobbles` capability.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { accountKey, type StoredAccount } from '../../accounts/accountStore';
import wired from '../../api/fixtures/scrobbles/wired.json';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { type AppState, initialAppState } from '../../state/appState';
import { listensWindowOpen } from '../../state/listensWindow';
import { appReducer } from '../../state/reducer';
import { sessionHasFeature } from '../../state/selectors';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { CatchUpButton } from '../../test/catchUp';
import { runKindPost } from '../../test/kindPost';
import { server } from '../../test/server';
import { activeWindow, windowId } from '../../windows/model';

const ORIGIN = 'https://wired.example';
const LIST = `${ORIGIN}/api/v1/pleroma/accounts/9/scrobbles`;

const ACCOUNT: StoredAccount = {
  key: accountKey(ORIGIN, '1'),
  origin: ORIGIN,
  accountId: '1',
  handle: 'lain@wired.example',
  token: 'never-logged',
  refreshToken: null,
  expiresAt: null,
};

const OPEN = listensWindowOpen({ id: '9', handle: 'alice@wired.example' }, ACCOUNT.key);
const WINDOW = windowId(OPEN.ref);

const [FIRST] = wired;

/** The wire listen {@link id} titled {@link title}. */
function wire(id: string, title: string): unknown {
  return { ...FIRST, id, title };
}

/** The viewer signed in with the window open, on an instance with scrobbles if {@link known}. */
function opened(known = true): AppState {
  const signed = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [ACCOUNT],
    activeKey: ACCOUNT.key,
  });
  const capabilities = capabilitiesOn('wired', ['scrobbles']);
  const profiled = known
    ? appReducer(signed, {
        type: 'profile',
        profile: { origin: ORIGIN, title: 'wired', capabilities },
      })
    : signed;
  return appReducer(profiled, { type: 'windows', action: OPEN });
}

/** Whether the viewer's instance still has scrobbles. */
function Flag(): JSX.Element {
  const has = sessionHasFeature(useAppState(), ACCOUNT.key, 'scrobbles');
  return <output>{has ? 'has scrobbles' : 'no scrobbles'}</output>;
}

function show(state: AppState = opened()): void {
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={state}>
      <Component windowId={WINDOW} />
      <CatchUpButton windowId={WINDOW} />
      <Flag />
    </AppStateProvider>,
  );
}

/** Answer the list with {@link page}'s answer for each `max_id`. */
function serve(page: (maxId: string | null) => Response): void {
  server.use(
    http.get(LIST, ({ request }) => {
      const url = new URL(request.url);

      expect(url.searchParams.get('limit')).toBe('20');

      return page(url.searchParams.get('max_id'));
    }),
  );
}

describe('the listens window kind', () => {
  it('is the definition for the listens kind, titled and posting as its account', async () => {
    const state = opened();
    const win = activeWindow(state.windows);

    const run = await runKindPost(windowKind, { state, win, origin: ORIGIN }, 'sup');

    expect(windowKind.kind).toBe('listens');
    expect(windowKind.topic(win, state)).toBe('♪ @alice@wired.example');
    expect(run.result).toBeNull();
  });

  it('shows the newest at the bottom and pages older at the top', async () => {
    const link = `<${LIST}?max_id=2>; rel="next"`;
    serve((maxId) =>
      maxId === null
        ? HttpResponse.json([wire('3', 'third'), wire('2', 'second')], { headers: { Link: link } })
        : HttpResponse.json([wire('1', 'first')]),
    );
    show();
    await screen.findByText('third');

    fireEvent.scroll(screen.getByRole('log', { name: '♪ @alice@wired.example' }));
    await screen.findByText('first');

    expect(screen.getByRole('log')).toHaveTextContent(/first.*second.*third/u);
  });

  it('catches up with what is newer', async () => {
    let page = [wire('1', 'first')];
    serve(() => HttpResponse.json(page));
    show();
    await screen.findByText('first');
    page = [wire('2', 'second'), wire('1', 'first')];

    fireEvent.click(screen.getByRole('button', { name: 'catch up' }));
    await screen.findByText('second');

    expect(screen.getByRole('log')).toHaveTextContent(/first.*second/u);
  });

  it('says an account has no listens', async () => {
    serve(() => HttpResponse.json([]));
    show();

    const notice = await screen.findByText("@alice@wired.example hasn't posted any listens.");

    expect(notice).toBeInTheDocument();
  });

  it('prints a failure and keeps the capability', async () => {
    serve(() => HttpResponse.json({ error: 'broken' }, { status: 500 }));
    show();

    const line = await screen.findByText(/HTTP 500/u);

    expect(line).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('has scrobbles');
  });

  it('drops the capability on a 404', async () => {
    serve(() => HttpResponse.json({ error: 'Record not found' }, { status: 404 }));
    show();

    await screen.findByText(/HTTP 404/u);

    expect(screen.getByRole('status')).toHaveTextContent('no scrobbles');
  });

  it('only prints a 404 from an instance never detected', async () => {
    serve(() => HttpResponse.json({ error: 'Record not found' }, { status: 404 }));
    show(opened(false));

    const line = await screen.findByText(/HTTP 404/u);

    expect(line).toBeInTheDocument();
  });

  it('names a window that is not open plainly', () => {
    const { Component } = windowKind;
    render(
      <AppStateProvider initial={initialAppState()}>
        <Component windowId="listens:never:opened" />
      </AppStateProvider>,
    );

    expect(screen.getByRole('log', { name: 'listens' })).toBeEmptyDOMElement();
  });
});
