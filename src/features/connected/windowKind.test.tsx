/**
 * Tests for the connected window kind: it loads the ranked feed, pages older
 * by the `Link` cursor, starts again from the top when an older page's ranking
 * snapshot expired, prints a 410 on the first page without retrying, and posts
 * as the window's account.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { accountWindowOpen } from '../../state/accountWindow';
import { publishedAction } from '../../state/catchUpSignal';
import { appReducer } from '../../state/reducer';
import type { AppAction } from '../../state/reducer';
import { AppStateProvider, useAppDispatch } from '../../state/StateContext';
import { LAIN, signedInBoth } from '../../test/bookmarkDesk';
import { CatchUpButton } from '../../test/catchUp';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import { activeWindow, windowId } from '../../windows/model';

const URL_OF_FEED = `${LAIN.origin}/api/v1/wired/timelines/connected`;
const OPEN = accountWindowOpen('connected', LAIN, LAIN.key);
const WINDOW = windowId(OPEN.ref);
const NEXT = `<${URL_OF_FEED}?page=snap-1&offset=40&limit=40>; rel="next"`;

const BEST = status('5', { content: '<p>best ranked</p>' });
const OLDER = status('3', { content: '<p>ranked lower</p>' });
const FRESH = status('9', { content: '<p>fresh ranking</p>' });

/** The 410 wired-be answers for a snapshot that is gone. */
function expired(): Response {
  return HttpResponse.json({ error: 'snapshot expired' }, { status: 410 });
}

/** Serve each request from {@link answer}, recording the query it carried, keys sorted. */
function serveFeed(answer: (query: URLSearchParams, nth: number) => Response): string[] {
  const asked: string[] = [];
  server.use(
    http.get(URL_OF_FEED, ({ request }) => {
      const url = new URL(request.url);
      url.searchParams.sort();
      asked.push(url.search);
      return answer(url.searchParams, asked.length);
    }),
  );
  return asked;
}

/** The first page with its cursor, then {@link later} for the page behind it. */
function paged(later: () => Response): string[] {
  return serveFeed((query, nth) => {
    if (query.has('page')) {
      return later();
    }
    return nth === 1
      ? HttpResponse.json([BEST], { headers: { Link: NEXT } })
      : HttpResponse.json([FRESH, BEST]);
  });
}

/** A button that asks for the window's older page. */
function Older(): JSX.Element {
  const dispatch = useAppDispatch();
  return (
    <button
      onClick={() => {
        dispatch({ type: 'requestOlder', windowId: WINDOW });
      }}
      type="button"
    >
      older
    </button>
  );
}

/** Show the window with buttons that page older and catch up. */
function show(): void {
  const opened = appReducer(signedInBoth(), { type: 'windows', action: OPEN });
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={opened}>
      <Component windowId={WINDOW} />
      <CatchUpButton windowId={WINDOW} />
      <Older />
    </AppStateProvider>,
  );
}

/**
 * Mount only the window's catch-up, as when no pane draws it, with its button.
 * The window has already loaded a post: an empty one is left to its first load.
 */
function showUndrawn(): void {
  const windows = appReducer(signedInBoth(), { type: 'windows', action: OPEN });
  const filled = appReducer(windows, {
    type: 'statuses',
    windowId: WINDOW,
    statuses: [BEST],
    where: 'newer',
  });
  const opened = appReducer(filled, { type: 'load', windowId: WINDOW, load: 'loaded' });
  const { CatchUp } = windowKind;
  if (CatchUp === undefined) {
    throw new Error('the connected window kind has no catch-up');
  }
  render(
    <AppStateProvider initial={opened}>
      <CatchUp windowId={WINDOW} />
      <CatchUpButton windowId={WINDOW} />
    </AppStateProvider>,
  );
}

/** Press the button called {@link name}. */
function press(name: string): void {
  act(() => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
}

describe('the connected window kind', () => {
  it('topics its window', () => {
    const state = appReducer(signedInBoth(), { type: 'windows', action: OPEN });

    expect(windowKind.kind).toBe('connected');
    expect(windowKind.topic(activeWindow(state.windows), state)).toBe(
      'ranked for you from who you follow, what they share and a little exploration',
    );
  });

  it('shows the first page of the ranked feed', async () => {
    const asked = paged(() => HttpResponse.json([]));

    show();

    const shown = await screen.findByText('best ranked');

    expect(shown).toBeInTheDocument();
    expect(screen.getByRole('log', { name: 'connected' })).toBeInTheDocument();
    expect(asked).toStrictEqual(['?limit=40']);
  });

  it('pages older by the cursor of the Link header', async () => {
    const asked = paged(() => HttpResponse.json([OLDER]));
    show();
    await screen.findByText('best ranked');

    press('older');
    await screen.findByText('ranked lower');

    expect(asked).toStrictEqual(['?limit=40', '?limit=40&offset=40&page=snap-1']);
  });

  it('catches up from the newest page alone, adding only new posts', async () => {
    const asked = paged(() => HttpResponse.json([]));
    show();
    await screen.findByText('best ranked');

    press('catch up');
    const added = await screen.findByText('fresh ranking');

    expect(added).toBeInTheDocument();
    expect(screen.getAllByText('best ranked')).toHaveLength(1);
    expect(asked).toStrictEqual(['?limit=40', '?limit=40']);
  });

  it('catches up the same way while no pane draws it', async () => {
    const asked = serveFeed(() => HttpResponse.json([BEST]));
    showUndrawn();

    press('catch up');

    await vi.waitFor(() => {
      expect(asked).toStrictEqual(['?limit=40']);
    });
  });

  it('starts again from the top once when the snapshot of an older page expired', async () => {
    const asked = paged(expired);
    show();
    await screen.findByText('best ranked');

    press('older');
    const added = await screen.findByText('fresh ranking');

    expect(added).toBeInTheDocument();
    expect(screen.getAllByText('best ranked')).toHaveLength(1);
    expect(asked).toStrictEqual(['?limit=40', expect.stringContaining('page=snap-1'), '?limit=40']);
  });

  it('prints a 410 on the first page as an error, with no retry', async () => {
    const asked = serveFeed(expired);

    show();
    const printed = await screen.findByText(/snapshot expired/u);

    expect(printed).toBeInTheDocument();
    expect(asked).toStrictEqual(['?limit=40']);
  });

  it('posts as the window’s account and only confirms it', async () => {
    server.use(http.post(`${LAIN.origin}/api/v1/statuses`, () => HttpResponse.json(status('42'))));
    const state = appReducer(signedInBoth(), { type: 'windows', action: OPEN });
    const dispatch = vi.fn<(action: AppAction) => void>();

    const refusal = await windowKind.onPost?.({ text: 'sup' }, activeWindow(state.windows), {
      state,
      dispatch,
      now: () => new Date(),
    });

    expect(refusal).toBeNull();
    expect(dispatch.mock.calls).toStrictEqual([
      [publishedAction(LAIN.key)],
      [expect.objectContaining({ type: 'print', windowId: WINDOW })],
    ]);
  });
});
