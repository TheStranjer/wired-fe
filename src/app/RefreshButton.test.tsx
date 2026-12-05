/**
 * Tests for the `↻` title-bar button (decision 21): it runs `/refresh` on its
 * pane, which catches the window up, and only windows that can catch up have it.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { useEffect, useRef, type JSX } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { DesktopView } from './DesktopView';
import { command as refresh } from '../commands/defs/refresh';
import { dispatchInput } from '../commands/dispatch';
import { buildRegistry } from '../commands/registry';
import { appReducer } from '../state/reducer';
import { AppStateProvider, useAppDispatch, useAppState } from '../state/StateContext';
import { fakeCommandContext } from '../test/commandContext';
import { A_ACCOUNT, A_ORIGIN, feedState } from '../test/feedWindow';
import { status } from '../test/fixtures';
import { twoPanes } from '../test/phantomPanes';
import { server } from '../test/server';
import { PostActionsProvider, type PostActions } from '../views/PostActionsContext';
import { type WindowRef, windowId } from '../windows/model';

/** Lends the views a runner that runs lines through the real `/refresh`. */
function Runner(props: { readonly ran: (line: string) => void }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const runRef = useRef<PostActions['run']>(() => undefined);
  useEffect(() => {
    runRef.current = ({ line }) => {
      const registry = buildRegistry([refresh]);
      if (!registry.ok) {
        throw new Error(registry.error);
      }
      props.ran(line);
      const context = fakeCommandContext({
        state,
        windows: state.windows,
        dispatch,
        registry: registry.value,
      });
      void dispatchInput(line, context, async () => {
        await Promise.resolve();
      });
    };
  });
  const actions: PostActions = {
    linesFor: () => ({}),
    run: (line) => {
      runRef.current(line);
    },
  };
  return (
    <PostActionsProvider actions={actions}>
      <DesktopView />
    </PostActionsProvider>
  );
}

describe('the ↻ button', () => {
  it('runs /refresh, which brings in what the window missed', async () => {
    const home: WindowRef = { kind: 'home', accountKey: A_ACCOUNT.key, target: null };
    const id = windowId(home);
    server.use(
      http.get(`${A_ORIGIN}/api/v1/timelines/home`, () =>
        HttpResponse.json([status('2', { content: '<p>missed post</p>' }), status('1')]),
      ),
    );
    const opened = appReducer(feedState([]), {
      type: 'windows',
      action: { type: 'open', ref: home, title: 'home' },
    });
    const posted = appReducer(opened, {
      type: 'statuses',
      windowId: id,
      statuses: [status('1')],
      where: 'newer',
    });
    const ran = vi.fn();
    render(
      <AppStateProvider
        initial={appReducer(posted, { type: 'load', windowId: id, load: 'loaded' })}
      >
        <Runner ran={ran} />
      </AppStateProvider>,
    );

    const button = screen.getByRole('button', { name: 'Refresh home' });

    expect(button).toHaveTextContent('↻');
    expect(button).toHaveAttribute(
      'title',
      'Load what this window missed: /refresh (Ctrl+b r, w r)',
    );

    fireEvent.click(button);

    await screen.findByText('missed post');

    expect(ran).toHaveBeenCalledExactlyOnceWith('/refresh');
  });

  it('is not on a window that cannot catch up', () => {
    render(
      <AppStateProvider initial={twoPanes()}>
        <DesktopView />
      </AppStateProvider>,
    );

    expect(screen.queryByRole('button', { name: /^Refresh / })).not.toBeInTheDocument();
  });
});
