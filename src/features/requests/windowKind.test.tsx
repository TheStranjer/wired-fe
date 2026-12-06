/**
 * Tests for the requests window kind: a row per pending request with its
 * sanitised name and buttons, the outcome of an answered row, the empty
 * state, reading further pages and a failed load.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import type { AppState } from '../../state/appState';
import { requestsWindowOpen } from '../../state/requestsWindow';
import { AppStateProvider, useAppDispatch } from '../../state/StateContext';
import { LAIN, ORIGIN, requestSession, servePages, wireAccount } from '../../test/followRequests';
import { server } from '../../test/server';
import { PostActionsProvider } from '../../views/PostActionsContext';
import { type WindowState, windowId } from '../../windows/model';

const LIST = `${ORIGIN}/api/v1/follow_requests`;
const OPEN = requestsWindowOpen(LAIN, LAIN.key);
const WINDOW_ID = windowId(OPEN.ref);

/** A button that records bob's request as rejected, as `/reject` would. */
function Answer(): JSX.Element {
  const dispatch = useAppDispatch();
  return (
    <button
      onClick={() => {
        dispatch({
          type: 'followRequestAnswered',
          accountKey: LAIN.key,
          accountId: '2',
          outcome: 'rejected',
        });
      }}
      type="button"
    >
      answer
    </button>
  );
}

/** Two askers: one with markup in the name, one with no name. */
function serveAskers(): void {
  server.use(
    http.get(LIST, () =>
      HttpResponse.json([
        wireAccount('2', 'bob', '<img src=x>Bobby'),
        wireAccount('3', 'eiri@remote.example', ''),
      ]),
    ),
  );
}

/** The two rows, once they are shown. */
async function rows(): Promise<{ readonly first: HTMLElement; readonly second: HTMLElement }> {
  const [first, second] = await screen.findAllByRole('listitem');
  if (first === undefined || second === undefined) {
    throw new Error('two rows expected');
  }
  return { first, second };
}

/** The requests window the session opened, and that session. */
function opened(): { readonly state: AppState; readonly win: WindowState } {
  const state = requestSession({ type: 'windows', action: OPEN });
  const win = state.windows.windows.find((candidate) => candidate.id === WINDOW_ID);
  if (win === undefined) {
    throw new Error('the requests window did not open');
  }
  return { state, win };
}

/** Render the window over the session, recording the lines its buttons run. */
function renderWindow(): ReturnType<typeof vi.fn> {
  const run = vi.fn();
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={requestSession({ type: 'windows', action: OPEN })}>
      <PostActionsProvider actions={{ linesFor: () => ({}), run }}>
        <Component windowId={WINDOW_ID} />
        <Answer />
      </PostActionsProvider>
    </AppStateProvider>,
  );
  return run;
}

describe('the requests window kind', () => {
  it('shows each asker’s picture, sanitised name and handle', async () => {
    serveAskers();
    renderWindow();

    const { first, second } = await rows();

    expect(within(first).getByText('<img src=x>Bobby')).toBeInTheDocument();
    expect(within(first).getByText('@bob')).toBeInTheDocument();
    expect(within(first).getByRole('img', { name: /@bob/u })).toBeInTheDocument();
    expect(within(second).getByText('eiri')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'more' })).not.toBeInTheDocument();
  });

  it('has buttons that run the commands, and keeps an answered row', async () => {
    serveAskers();
    const run = renderWindow();
    const { first } = await rows();

    fireEvent.click(within(first).getByRole('button', { name: 'Accept follow request from @bob' }));
    fireEvent.click(within(first).getByRole('button', { name: 'Reject follow request from @bob' }));

    expect(run.mock.calls).toStrictEqual([
      [{ line: '/accept @bob', prefill: false }],
      [{ line: '/reject @bob', prefill: false }],
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'answer' }));

    expect(within(first).getByText('rejected')).toBeInTheDocument();
    expect(
      within(first).queryByRole('button', { name: /follow request/u }),
    ).not.toBeInTheDocument();
  });

  it('says when nothing is pending', async () => {
    server.use(http.get(LIST, () => HttpResponse.json([])));
    renderWindow();

    const empty = await screen.findByText('No pending follow requests.');

    expect(empty).toBeInTheDocument();
  });

  it('reads the next page on more', async () => {
    servePages([wireAccount('2', 'bob')], [wireAccount('3', 'eiri', 'Eiri')]);
    renderWindow();

    fireEvent.click(await screen.findByRole('button', { name: 'more' }));

    const next = await screen.findByText('@eiri');

    expect(next).toBeInTheDocument();
    expect(screen.getByText('@bob')).toBeInTheDocument();
  });

  it('prints why the list could not be read', async () => {
    server.use(http.get(LIST, () => HttpResponse.json({ error: 'down' }, { status: 503 })));
    renderWindow();

    const failure = await screen.findByText('HTTP 503: down');

    expect(failure).toBeInTheDocument();
    expect(screen.queryByText('No pending follow requests.')).not.toBeInTheDocument();
  });

  it('is the definition of the requests kind, with its topic and posting', () => {
    const { state, win } = opened();

    expect(windowKind.kind).toBe('requests');
    expect(windowKind.topic(win, state)).toBe('follow requests');
    expect(windowKind.onPost).toBeDefined();
  });
});
