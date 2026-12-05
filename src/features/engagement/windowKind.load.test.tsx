/**
 * Tests for what the engagement window loads: paging older at the top, the
 * empty lines, reactions by emoji, failures, and a window with nothing to ask.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { ALICE, BOB, opened, REACTIONS, show, STATUS } from './engagementHarness';
import { windowKind } from './windowKind';
import wired from '../../api/fixtures/engagement/wired.json';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { server } from '../../test/server';
import type { WindowRef } from '../../windows/model';

/** Answer {@link url} with {@link body}. */
function serve(url: string, body: object, statusCode = 200): void {
  server.use(http.get(url, () => HttpResponse.json(body, { status: statusCode })));
}

describe('what the engagement window loads', () => {
  it('pages older by the Link cursor when the top is reached', async () => {
    server.use(
      http.get(`${STATUS}/favourited_by`, ({ request }) => {
        if (new URL(request.url).searchParams.get('max_id') === '9001') {
          return HttpResponse.json([BOB]);
        }
        return HttpResponse.json([ALICE], { headers: { Link: wired.link } });
      }),
    );
    show(opened('favourites'));
    await screen.findByRole('button', { name: /Alice/u });

    fireEvent.scroll(screen.getByRole('log'));
    const older = await screen.findByRole('button', { name: /Bob/u });
    const newer = screen.getByRole('button', { name: /Alice/u });

    expect(older.compareDocumentPosition(newer)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it.each([
    ['favourites', `${STATUS}/favourited_by`, 'Nobody has favourited this post yet.'],
    ['boosts', `${STATUS}/reblogged_by`, 'Nobody has boosted this post yet.'],
    ['reactions', REACTIONS, 'Nobody has reacted to this post yet.'],
  ] as const)('says nobody is in empty %s', async (tab, url, words) => {
    serve(url, []);
    show(opened(tab));

    const notice = await screen.findByText(words);

    expect(notice).toBeInTheDocument();
  });

  it('gives each reaction a section of its emoji, count and accounts', async () => {
    serve(REACTIONS, wired.reactions);
    show(opened('reactions'));

    const fire = await screen.findByRole('heading', { name: '🔥, 1 reaction' });

    expect(fire).toBeInTheDocument();
    expect(screen.getByRole('img', { name: ':wiredcat:' })).toHaveAttribute(
      'src',
      'https://wired.example/emoji/wiredcat.png',
    );
    expect(screen.getAllByRole('button', { name: /Alice/u })).toHaveLength(2);
  });

  it.each([
    ['favourites', `${STATUS}/favourited_by`],
    ['reactions', REACTIONS],
  ] as const)('prints a failure of %s', async (tab, url) => {
    serve(url, { error: 'boom' }, 500);
    show(opened(tab));

    const line = await screen.findByText(/boom/u);

    expect(line).toBeInTheDocument();
  });

  it('draws nothing for a window that has gone', () => {
    const { Component } = windowKind;

    const { container } = render(
      <AppStateProvider initial={initialAppState()}>
        <Component windowId="gone" />
      </AppStateProvider>,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('reads favourites when the ref names no list, and asks nothing without an account', () => {
    const ref: WindowRef = { kind: 'engagement', accountKey: null, target: null };
    const state = appReducer(initialAppState(), {
      type: 'windows',
      action: { type: 'open', ref, title: 'who' },
    });

    show(state);

    expect(screen.getByRole('tab', { name: 'Favourites' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.queryByRole('tab', { name: 'Reactions' })).toBeNull();
  });
});
