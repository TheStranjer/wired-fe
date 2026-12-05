/**
 * Tests for catching a feed window up (decision 21) over the shared MSW server:
 * each source reads down to its own newest item, a failing one does not stop
 * the rest, and the gap line stays before its block.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { useFeed } from './useFeed';
import type { FeedSpec } from '../../state/feeds';
import { AppStateProvider, useAppDispatch } from '../../state/StateContext';
import { CatchUpButton, gate, Hideable } from '../../test/catchUp';
import { A_HOME, B_HOME, Probe, feed, lines, post } from '../../test/feedHost';
import {
  A_ACCOUNT,
  A_ORIGIN,
  B_ACCOUNT,
  B_ORIGIN,
  feedState,
  feedWindowId,
} from '../../test/feedWindow';
import { server } from '../../test/server';

const WINDOW = feedWindowId('f1');
const A_URL = `${A_ORIGIN}/api/v1/timelines/home`;
const B_URL = `${B_ORIGIN}/api/v1/timelines/home`;
const GAP = "system Some posts between here and the newest weren't loaded.";

function Loader(): JSX.Element {
  useFeed(WINDOW);
  return <span />;
}

/** Remove every saved feed, as `/feed rm` does. */
function ForgetFeeds(): JSX.Element {
  const dispatch = useAppDispatch();
  return (
    <button
      onClick={() => {
        dispatch({ type: 'settings', settings: { feeds: [] } });
      }}
      type="button"
    >
      forget
    </button>
  );
}

/** Answer {@link url} with `page(max_id)`, recording the `max_id`s asked for. */
function serve(url: string, page: (maxId: string | null) => Response | Promise<Response>) {
  const asked: (string | null)[] = [];
  server.use(
    http.get(url, async ({ request }) => {
      const maxId = new URL(request.url).searchParams.get('max_id');
      asked.push(maxId);
      return await page(maxId);
    }),
  );
  return asked;
}

function json(...items: readonly unknown[]): Response {
  return HttpResponse.json(items);
}

function broken(): Response {
  return HttpResponse.json({ error: 'Boom' }, { status: 500 });
}

/** The scrollback with the accounts shortened to `A` and `B`. */
function shown(): string {
  return lines()
    .textContent.replaceAll(`@${A_ACCOUNT.key}`, '@A')
    .replaceAll(`@${B_ACCOUNT.key}`, '@B');
}

async function reads(text: string): Promise<void> {
  await waitFor(() => {
    expect(shown()).toBe(text);
  });
}

/** Show the feed of {@link sources} and wait for its first load. */
async function open(sources: FeedSpec['sources']): Promise<void> {
  render(
    <AppStateProvider initial={feedState([feed(sources)])}>
      <Hideable>
        <Loader />
      </Hideable>
      <CatchUpButton windowId={WINDOW} />
      <ForgetFeeds />
      <Probe windowId={WINDOW} />
    </AppStateProvider>,
  );
  await screen.findByText('load:loaded exhausted:true');
}

/** The two home timelines, each with one post, loaded. */
async function openTwo(): Promise<void> {
  serve(A_URL, () => json(post('a1', 1)));
  serve(B_URL, () => json(post('b2', 2)));
  await open([A_HOME, B_HOME]);
}

/** Account A's two pages: the lower one meets what is loaded. */
function twoPages(maxId: string | null): Response {
  return maxId === null ? json(post('a5', 5)) : json(post('a3', 3), post('a1', 1));
}

/** A new post on every page, so the source never meets what is loaded. */
function endless(): () => Response {
  let page = 0;
  return () => {
    page += 1;
    return json(post(`n${String(page)}`, 60 - page));
  };
}

function catchUp(): void {
  fireEvent.click(screen.getByRole('button', { name: 'catch up' }));
}

describe('catching a feed up', () => {
  it('reads each source down to its own newest item', async () => {
    await openTwo();
    const a = serve(A_URL, twoPages);
    const b = serve(B_URL, () => json(post('b4', 4), post('b2', 2)));

    catchUp();

    await reads('a1@A | b2@B | a3@A | b4@B | a5@A');

    expect(a).toStrictEqual([null, 'a5']);
    expect(b).toStrictEqual([null]);
  });

  it('merges the other sources when one fails, with one line for it', async () => {
    await openTwo();
    serve(A_URL, () => json(post('a3', 3), post('a1', 1)));
    serve(B_URL, broken);

    catchUp();

    await reads('a1@A | b2@B | a3@A | system @navi@b.example:home failed: HTTP 500: Boom');

    expect(screen.getByText('load:loaded exhausted:true')).toBeInTheDocument();
  });

  it('keeps the gap line before the block of the source that hit the cap', async () => {
    await openTwo();
    serve(A_URL, endless());
    serve(B_URL, () => json(post('b2', 2)));

    catchUp();

    await reads(`a1@A | b2@B | ${GAP} | n5@A | n4@A | n3@A | n2@A | n1@A`);

    expect(screen.getByText('load:loaded exhausted:true')).toBeInTheDocument();
  });

  it('takes one page of a source that has brought nothing yet', async () => {
    serve(A_URL, () => json(post('a1', 1)));
    serve(B_URL, broken);
    await open([A_HOME, B_HOME]);
    serve(A_URL, () => json(post('a1', 1)));
    const b = serve(B_URL, () => json(post('b2', 2)));

    catchUp();

    await waitFor(() => {
      expect(shown()).toContain('b2@B');
    });

    expect(b).toStrictEqual([null]);
  });

  it('stops a conversation list at anything older than its newest word', async () => {
    const url = `${A_ORIGIN}/api/v1/conversations`;
    const talk = (id: string, minutes: number) => ({
      id,
      accounts: [],
      unread: false,
      last_status: post(`s${String(minutes)}`, minutes),
    });
    serve(url, () => json(talk('c1', 1)));
    await open([{ accountKey: A_ACCOUNT.key, source: 'dms' }]);
    const asked = serve(url, () => json(talk('c1', 5), talk('c0', 0)));

    catchUp();

    await reads('s1@A | s5@A');

    expect(asked).toStrictEqual([null]);
  });

  it('takes the newest bookmarks only, never paging down by a post id', async () => {
    const url = `${A_ORIGIN}/api/v1/bookmarks`;
    serve(url, () => json(post('a1', 1)));
    await open([{ accountKey: A_ACCOUNT.key, source: 'bookmarks' }]);
    const asked = serve(url, () => json(post('a3', 3)));

    catchUp();

    await reads('a1@A | a3@A');

    expect(asked).toStrictEqual([null]);
  });

  it('asks nothing once the feed is gone', async () => {
    await openTwo();
    const a = serve(A_URL, () => json());

    fireEvent.click(screen.getByRole('button', { name: 'forget' }));
    catchUp();

    expect(a).toStrictEqual([]);
  });

  it('reports nothing once the window is gone', async () => {
    await openTwo();
    const reached = gate();
    const held = gate();
    serve(A_URL, async () => {
      reached.open();
      await held.opened;
      return json(post('a3', 3), post('a1', 1));
    });
    serve(B_URL, () => json(post('b2', 2)));

    catchUp();
    await reached.opened;
    fireEvent.click(screen.getByRole('button', { name: 'hide' }));
    held.open();

    expect(shown()).toBe('a1@A | b2@B');
  });
});
