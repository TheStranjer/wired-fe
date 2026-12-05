/**
 * Tests for catching a paged window up (decision 21) over the shared MSW
 * server: overlap, a gap paged down, the cap and its line, one in flight per
 * window, the buffers and windows that ask nothing, and a failure.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { useTimeline } from './useTimeline';
import { homeTimeline } from '../api/endpoints/timelines';
import type { AppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { AppStateProvider } from '../state/StateContext';
import { CatchUpButton, gate, Hideable } from '../test/catchUp';
import { Probe, lines } from '../test/feedHost';
import { A_ACCOUNT, A_ORIGIN, feedState } from '../test/feedWindow';
import { status } from '../test/fixtures';
import { server } from '../test/server';
import { type WindowRef, windowId } from '../windows/model';

const HOME: WindowRef = { kind: 'home', accountKey: A_ACCOUNT.key, target: null };
const WINDOW = windowId(HOME);
const URL_HOME = `${A_ORIGIN}/api/v1/timelines/home`;
const GAP = "system Some posts between here and the newest weren't loaded.";

/** A home window of `ref`, loaded, showing post `1` unless `ids` says otherwise. */
function loaded(ids: readonly string[] = ['1'], ref: WindowRef = HOME): AppState {
  const opened = appReducer(feedState([]), {
    type: 'windows',
    action: { type: 'open', ref, title: 'home' },
  });
  const filled = appReducer(opened, {
    type: 'statuses',
    windowId: windowId(ref),
    statuses: ids.map((id) => status(id)),
    where: 'newer',
  });
  return appReducer(filled, { type: 'load', windowId: windowId(ref), load: 'loaded' });
}

function Loader(props: { readonly windowId: string }): JSX.Element {
  useTimeline(props.windowId, homeTimeline);
  return <span />;
}

function show(state: AppState, id: string = WINDOW, panes = 1): void {
  render(
    <AppStateProvider initial={state}>
      <Hideable>
        {['first', 'second'].slice(0, panes).map((pane) => (
          <Loader key={pane} windowId={id} />
        ))}
      </Hideable>
      <CatchUpButton windowId={id} />
      <Probe windowId={id} />
    </AppStateProvider>,
  );
}

/** Answer each request with `page(max_id)`, recording the `max_id`s asked for. */
function serve(page: (maxId: string | null) => Response | Promise<Response>): (string | null)[] {
  const asked: (string | null)[] = [];
  server.use(
    http.get(URL_HOME, async ({ request }) => {
      const maxId = new URL(request.url).searchParams.get('max_id');
      asked.push(maxId);
      return await page(maxId);
    }),
  );
  return asked;
}

function posts(...ids: readonly string[]): Response {
  return HttpResponse.json(ids.map((id) => status(id)));
}

/** The newest page holds two new posts; the one below it meets the buffer. */
function overlapping(maxId: string | null): Response {
  return maxId === null ? posts('4', '3') : posts('3', '2', '1');
}

/** One post a page, counting down from 100: never meets the buffer. */
function endless(maxId: string | null): Response {
  return posts(String(maxId === null ? 100 : Number(maxId) - 1));
}

function catchUp(): void {
  fireEvent.click(screen.getByRole('button', { name: 'catch up' }));
}

/** The scrollback with the account left off every post. */
function shown(): string {
  return lines().textContent.replaceAll(`@${A_ACCOUNT.key}`, '');
}

async function reads(text: string): Promise<void> {
  await waitFor(() => {
    expect(shown()).toBe(text);
  });
}

describe('catching a paged window up', () => {
  it('merges only what is newer when the first page overlaps', async () => {
    const asked = serve(() => posts('3', '2', '1', '0'));
    show(loaded());

    catchUp();

    await reads('1 | 2 | 3');

    expect(asked).toStrictEqual([null]);
  });

  it('pages down through a gap until it meets the buffer, without duplicates', async () => {
    const asked = serve(overlapping);
    show(loaded());

    catchUp();

    await reads('1 | 2 | 3 | 4');

    expect(asked).toStrictEqual([null, '3']);
  });

  it('stops at five pages and marks the gap', async () => {
    const asked = serve(endless);
    show(loaded());

    catchUp();

    await reads(`1 | ${GAP} | 96 | 97 | 98 | 99 | 100`);

    expect(asked).toStrictEqual([null, '100', '99', '98', '97']);
  });

  it('ignores a request while one is in flight, even from a second pane', async () => {
    const held = gate();
    const asked = serve(async () => {
      await held.opened;
      return posts('2', '1');
    });
    show(loaded(), WINDOW, 2);

    catchUp();
    catchUp();
    held.open();

    await reads('1 | 2');

    expect(asked).toHaveLength(1);

    catchUp();

    await waitFor(() => {
      expect(asked).toHaveLength(2);
    });
  });

  it('asks nothing for a buffer with no posts', () => {
    const asked = serve(() => posts('2'));
    show(loaded([]));

    catchUp();

    expect(asked).toStrictEqual([]);
  });

  it('asks nothing for a window whose account is not signed in', () => {
    const asked = serve(() => posts('2'));
    const stranger = { ...HOME, accountKey: `${A_ORIGIN}#404` };
    show(loaded(['1'], stranger), windowId(stranger));

    catchUp();

    expect(asked).toStrictEqual([]);
  });

  it('prints one line for a failure and leaves the buffer as it was', async () => {
    serve(() => HttpResponse.json({ error: 'Boom' }, { status: 500 }));
    show(loaded());

    catchUp();

    await reads('1 | system HTTP 500: Boom');

    expect(screen.getByText('load:loaded exhausted:false')).toBeInTheDocument();
  });

  it('reports nothing once the window is gone', async () => {
    const reached = gate();
    const held = gate();
    serve(async () => {
      reached.open();
      await held.opened;
      return posts('2', '1');
    });
    show(loaded());

    catchUp();
    await reached.opened;
    fireEvent.click(screen.getByRole('button', { name: 'hide' }));
    held.open();

    expect(shown()).toBe('1');
  });
});
