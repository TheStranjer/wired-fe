/**
 * Tests for the trending window kind: it loads the ranked list, pages older by
 * the offset worked out from a full page, stops after a short one, catches up
 * from the first page alone and posts as the window's account.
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

const URL_OF_TRENDS = `${LAIN.origin}/api/v1/trends/statuses`;
const OPEN = accountWindowOpen('trending', LAIN, LAIN.key);
const WINDOW = windowId(OPEN.ref);

const BEST = status('5', { content: '<p>best ranked</p>' });
/** A whole first page: the best post and 39 more below it, so there is a next offset. */
const FULL = [BEST, ...Array.from({ length: 39 }, (_, nth) => status(`full-${String(nth)}`))];
const OLDER = status('3', { content: '<p>ranked lower</p>' });
const FRESH = status('9', { content: '<p>fresh ranking</p>' });

/** Serve each request from {@link answer}, recording the query it carried, keys sorted. */
function serveTrends(answer: (query: URLSearchParams, nth: number) => Response): string[] {
  const asked: string[] = [];
  server.use(
    http.get(URL_OF_TRENDS, ({ request }) => {
      const url = new URL(request.url);
      url.searchParams.sort();
      asked.push(url.search);
      return answer(url.searchParams, asked.length);
    }),
  );
  return asked;
}

/** A full first page, then a short older one; a second first page leads with a fresh post. */
function paged(): string[] {
  return serveTrends((query, nth) => {
    if (query.has('offset')) {
      return HttpResponse.json([OLDER]);
    }
    return HttpResponse.json(nth === 1 ? FULL : [FRESH, BEST]);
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
    throw new Error('the trending window kind has no catch-up');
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

describe('the trending window kind', () => {
  it('topics its window', () => {
    const state = appReducer(signedInBoth(), { type: 'windows', action: OPEN });

    expect(windowKind.kind).toBe('trending');
    expect(windowKind.topic(activeWindow(state.windows), state)).toBe(
      'what is trending on this server right now',
    );
  });

  it('shows the first page of the trending posts', async () => {
    const asked = paged();

    show();

    const shown = await screen.findByText('best ranked');

    expect(shown).toBeInTheDocument();
    expect(screen.getByRole('log', { name: 'trending' })).toBeInTheDocument();
    expect(asked).toStrictEqual(['?limit=40']);
  });

  it('pages older by offset, appending the older posts at the top', async () => {
    const asked = paged();
    show();
    await screen.findByText('best ranked');

    press('older');
    const older = await screen.findByText('ranked lower');

    expect(older.compareDocumentPosition(screen.getByText('best ranked'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(asked).toStrictEqual(['?limit=40', '?limit=40&offset=40']);
  });

  it('stops paging after a short page', async () => {
    const asked = serveTrends(() => HttpResponse.json([BEST]));
    show();
    await screen.findByText('best ranked');

    press('older');
    press('catch up');

    await vi.waitFor(() => {
      expect(asked).toStrictEqual(['?limit=40', '?limit=40']);
    });
  });

  it('catches up from the first page alone, adding only new posts', async () => {
    const asked = paged();
    show();
    await screen.findByText('best ranked');

    press('catch up');
    const added = await screen.findByText('fresh ranking');

    expect(added).toBeInTheDocument();
    expect(screen.getAllByText('best ranked')).toHaveLength(1);
    expect(asked).toStrictEqual(['?limit=40', '?limit=40']);
  });

  it('catches up the same way while no pane draws it', async () => {
    const asked = serveTrends(() => HttpResponse.json([BEST]));
    showUndrawn();

    press('catch up');

    await vi.waitFor(() => {
      expect(asked).toStrictEqual(['?limit=40']);
    });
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
