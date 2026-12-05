/**
 * Tests for the notifications window under a filter: the first page and the
 * older ones ask the server for the filtered types, and the chips show which
 * filter is pressed.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { NotificationsWindow } from './NotificationsWindow';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { initialAppState } from '../../state/appState';
import { type AppAction, appReducer } from '../../state/reducer';
import { AppStateProvider, useAppDispatch } from '../../state/StateContext';
import { accountOn, signedInOn } from '../../test/backendSessions';
import { notification } from '../../test/fixtures';
import { server } from '../../test/server';
import { type WindowRef, windowId } from '../../windows/model';

const ORIGIN = 'https://wired.example';
const LIST = `${ORIGIN}/api/v1/notifications`;
const ACCOUNT = accountOn(ORIGIN, 'lain');
const NOTIFS: WindowRef = { kind: 'notifications', accountKey: ACCOUNT.key, target: null };
const WINDOW = windowId(NOTIFS);

const FILTERED: readonly AppAction[] = [
  ...signedInOn(ACCOUNT, capabilitiesOn('pleroma', [])),
  { type: 'windows', action: { type: 'open', ref: NOTIFS, title: 'notifs' } },
  { type: 'windows', action: { type: 'setFilter', id: WINDOW, filter: 'follows' } },
];

/** Asks for older history, as scrolling to the top does. */
function Older() {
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

/** Serves one follow per request, only the first linking to an older page; records the queries. */
function serveFollows(): URLSearchParams[] {
  const asked: URLSearchParams[] = [];
  server.use(
    http.get(LIST, ({ request }) => {
      asked.push(new URL(request.url).searchParams);
      const headers = new Headers();
      if (asked.length === 1) {
        headers.set('Link', `<${LIST}?max_id=5>; rel="next"`);
      }
      return HttpResponse.json([notification(String(10 - asked.length), null)], { headers });
    }),
  );
  return asked;
}

describe(NotificationsWindow, () => {
  it('pages the filtered list, first page and older', async () => {
    const asked = serveFollows();
    render(
      <AppStateProvider initial={FILTERED.reduce(appReducer, initialAppState())}>
        <NotificationsWindow windowId={WINDOW} />
        <Older />
      </AppStateProvider>,
    );

    await screen.findByText(/followed you/u);
    fireEvent.click(screen.getByRole('button', { name: 'older' }));

    await expect.poll(() => screen.queryAllByText(/followed you/u)).toHaveLength(2);

    expect(asked.map((query) => query.getAll('include_types[]'))).toStrictEqual([
      ['follow', 'follow_request'],
      ['follow', 'follow_request'],
    ]);
    expect(asked[1]?.get('max_id')).toBe('5');
    expect(screen.getByRole('button', { name: 'Follows', pressed: true })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1);
  });
});
