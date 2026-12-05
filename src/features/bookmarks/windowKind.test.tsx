/**
 * Tests for the bookmarks window kind: it loads the account's bookmarks newest
 * bookmark at the bottom, pages older by the `Link` cursor, loses a post that
 * is unbookmarked and gains one that is bookmarked, draws as cards or as
 * lines, catches up from the newest page alone, and posts as its account
 * without adding the post to the list.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import { bookmarksWindowOpen } from '../../state/bookmarksWindow';
import { statusUpdatedAction } from '../../state/bufferBroadcast';
import { publishedAction } from '../../state/catchUpSignal';
import { appReducer } from '../../state/reducer';
import type { AppAction } from '../../state/reducer';
import type { Density } from '../../state/settings';
import { AppStateProvider, useAppDispatch } from '../../state/StateContext';
import { LAIN, signedInBoth } from '../../test/bookmarkDesk';
import { CatchUpButton } from '../../test/catchUp';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import { activeWindow, windowId } from '../../windows/model';

const URL_OF_LIST = `${LAIN.origin}/api/v1/bookmarks`;
const OPEN = bookmarksWindowOpen(LAIN);
const WINDOW = windowId(OPEN.ref);

/** The two newest bookmarks, and the one behind the `Link` cursor. */
const NEWEST = status('5', { content: '<p>newest kept</p>', bookmarked: true });
const MIDDLE = status('9', { content: '<p>kept before</p>', bookmarked: true });
const OLDEST = status('7', { content: '<p>kept first</p>', bookmarked: true });
const ADDED = status('3', { content: '<p>just kept</p>', bookmarked: true });

/** Serve both pages, recording the `max_id` each request carried. */
function serveList(): (string | null)[] {
  const asked: (string | null)[] = [];
  server.use(
    http.get(URL_OF_LIST, ({ request }) => {
      const maxId = new URL(request.url).searchParams.get('max_id');
      asked.push(maxId);

      return maxId === null
        ? HttpResponse.json([NEWEST, MIDDLE], {
            headers: { Link: `<${URL_OF_LIST}?max_id=501>; rel="next"` },
          })
        : HttpResponse.json([OLDEST]);
    }),
  );
  return asked;
}

/** A button that asks the reducer for {@link action}. */
function Ask(props: { readonly name: string; readonly action: AppAction }): JSX.Element {
  const dispatch = useAppDispatch();
  return (
    <button
      onClick={() => {
        dispatch(props.action);
      }}
      type="button"
    >
      {props.name}
    </button>
  );
}

/** Show the window at {@link density}, with buttons that page and toggle. */
function show(density: Density = 'cards'): void {
  const settled = appReducer(signedInBoth(), { type: 'settings', settings: { density } });
  const opened = appReducer(settled, { type: 'windows', action: OPEN });
  const { Component } = windowKind;
  render(
    <AppStateProvider initial={opened}>
      <Component windowId={WINDOW} />
      <CatchUpButton windowId={WINDOW} />
      <Ask name="older" action={{ type: 'requestOlder', windowId: WINDOW }} />
      <Ask
        name="unkeep"
        action={statusUpdatedAction(status('9', { bookmarked: false }), LAIN.key)}
      />
      <Ask name="keep" action={statusUpdatedAction(ADDED, LAIN.key)} />
    </AppStateProvider>,
  );
}

/** The text of the log, one entry per line, top to bottom. */
function lines(): readonly string[] {
  const log = screen.getByRole('log', { name: 'bookmarks' });
  return [...log.children].map((line) => line.textContent);
}

/** Press the button called {@link name}. */
function press(name: string): void {
  act(() => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
}

describe('the bookmarks window kind', () => {
  it('topics its window', () => {
    const state = appReducer(signedInBoth(), { type: 'windows', action: OPEN });

    expect(windowKind.kind).toBe('bookmarks');
    expect(windowKind.topic(activeWindow(state.windows), state)).toBe('your bookmarks');
  });

  it.each(['cards', 'lines'] as const)(
    'loads as %s with the newest bookmark at the bottom, and pages older at the top',
    async (density) => {
      const asked = serveList();
      show(density);
      await screen.findByText('newest kept');

      press('older');
      await screen.findByText('kept first');

      expect(lines()).toStrictEqual([
        expect.stringContaining('kept first'),
        expect.stringContaining('kept before'),
        expect.stringContaining('newest kept'),
      ]);
      expect(asked).toStrictEqual([null, '501']);
    },
  );

  it('drops an unbookmarked post and adds a bookmarked one at the bottom', async () => {
    serveList();
    show();
    await screen.findByText('newest kept');

    press('unkeep');
    press('keep');

    expect(lines()).toStrictEqual([
      expect.stringContaining('newest kept'),
      expect.stringContaining('just kept'),
    ]);
  });

  it('catches up from the newest page alone, building no cursor from a post', async () => {
    serveList();
    show();
    await screen.findByText('newest kept');
    // The newest post shown was unbookmarked elsewhere, so no page holds it.
    const asked: string[] = [];
    server.use(
      http.get(URL_OF_LIST, ({ request }) => {
        asked.push(new URL(request.url).search);
        return HttpResponse.json([ADDED, MIDDLE], {
          headers: { Link: `<${URL_OF_LIST}?max_id=502>; rel="next"` },
        });
      }),
    );

    press('catch up');
    await screen.findByText('just kept');

    expect(asked).toStrictEqual(['?limit=40']);
  });

  it('posts as its account and only confirms, since a new post is no bookmark', async () => {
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
