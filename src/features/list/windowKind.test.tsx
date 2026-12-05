/**
 * Tests for the list window kind: its component pages the list its target
 * names, older posts included, and plain text typed there is a post as the
 * window's account.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { appReducer } from '../../state/reducer';
import { AppStateProvider, useAppDispatch } from '../../state/StateContext';
import { LAIN, keyOf, signedIn } from '../../test/accountWindows';
import { status } from '../../test/fixtures';
import { runKindPost } from '../../test/kindPost';
import { LIST_ORIGIN } from '../../test/listServer';
import { server } from '../../test/server';
import { activeWindow, type WindowRef, windowId } from '../../windows/model';

const REF: WindowRef = { kind: 'list', accountKey: keyOf(1), target: '7' };

/** Lain's session with the window of the list 7 open and active. */
const STATE = appReducer(signedIn([LAIN]).state, {
  type: 'windows',
  action: { type: 'open', ref: REF, title: 'list · Close Friends' },
});

/** Asks the reducer for one older page of the list window. */
function OlderButton(): JSX.Element {
  const dispatch = useAppDispatch();
  return (
    <button
      onClick={() => {
        dispatch({ type: 'requestOlder', windowId: windowId(REF) });
      }}
      type="button"
    >
      load older
    </button>
  );
}

/** Serves two pages of the list. */
function servePages(): void {
  const url = `${LIST_ORIGIN}/api/v1/timelines/list/7`;
  server.use(
    http.get(url, ({ request }) =>
      new URL(request.url).searchParams.get('max_id') === null
        ? HttpResponse.json([status('2', { content: '<p>newer one</p>' })], {
            headers: { Link: `<${url}?max_id=2>; rel="next"` },
          })
        : HttpResponse.json([status('1', { content: '<p>older one</p>' })]),
    ),
  );
}

describe('the list window kind', () => {
  it('pages the list into a log named for the window', async () => {
    servePages();
    render(
      <AppStateProvider initial={STATE}>
        <windowKind.Component windowId={windowId(REF)} />
        <OlderButton />
      </AppStateProvider>,
    );

    const newer = await screen.findByText('newer one');

    expect(newer).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'load older' }));
    const older = await screen.findByText('older one');

    expect(older).toBeInTheDocument();
    expect(screen.getByRole('log', { name: 'list · Close Friends' })).toBeInTheDocument();
    expect(windowKind.topic(activeWindow(STATE.windows), STATE)).toBe('list · Close Friends');
  });

  it('shows no posts in a window that is gone', () => {
    render(
      <AppStateProvider initial={signedIn([LAIN]).state}>
        <windowKind.Component windowId="gone" />
      </AppStateProvider>,
    );

    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('posts as the window’s account', async () => {
    const win = activeWindow(STATE.windows);

    const { result, bodies } = await runKindPost(
      windowKind,
      { state: STATE, win, origin: LIST_ORIGIN },
      'hello',
    );

    expect(result).toBeNull();
    expect(bodies).toMatchObject([{ status: 'hello' }]);
  });
});
