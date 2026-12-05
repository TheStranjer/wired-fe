/**
 * Tests for the start menu's lists level: the `Lists` row swaps the views for
 * the active account's lists, a list row opens its timeline as a float,
 * `Manage lists` opens the lists window, and Back returns to the views.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

import { StartMenu } from './StartMenu';
import { appReducer } from '../state/reducer';
import { AppStateProvider } from '../state/StateContext';
import { listContext } from '../test/listCommands';
import { LIST_ORIGIN, serveLists } from '../test/listServer';
import { server } from '../test/server';
import type { PostActionLine } from '../ui/postActionTypes';
import { PostActionsProvider } from '../views/PostActionsContext';

/** Draws the open menu on its lists level; answers the spy the rows run through. */
function openLists(): Mock<(line: PostActionLine) => void> {
  const run = vi.fn<(line: PostActionLine) => void>();
  const state = appReducer(listContext().state, { type: 'startMenu', open: true });
  render(
    <AppStateProvider initial={state}>
      <PostActionsProvider actions={{ linesFor: () => ({}), run }}>
        <StartMenu />
      </PostActionsProvider>
    </AppStateProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Lists' }));
  return run;
}

describe('the start menu’s lists', () => {
  it('opens a list as a float', async () => {
    serveLists();
    const run = openLists();

    expect(screen.getByRole('button', { name: '‹ Back' })).toHaveFocus();

    fireEvent.click(await screen.findByRole('button', { name: 'Close Friends' }));

    expect(run).toHaveBeenCalledWith({ line: '/float list 7', prefill: false });
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
  });

  it('opens the lists window from Manage lists', () => {
    serveLists();
    const run = openLists();

    fireEvent.click(screen.getByRole('button', { name: 'Manage lists' }));

    expect(run).toHaveBeenCalledWith({ line: '/float lists', prefill: false });
  });

  it('goes back to the views without running anything', () => {
    serveLists();
    const run = openLists();

    fireEvent.click(screen.getByRole('button', { name: '‹ Back' }));

    expect(screen.getByRole('button', { name: 'Home' })).toBeInTheDocument();
    expect(run).not.toHaveBeenCalled();
  });

  it('says why the lists could not be read', async () => {
    server.use(
      http.get(`${LIST_ORIGIN}/api/v1/lists`, () =>
        HttpResponse.json({ error: 'down' }, { status: 500 }),
      ),
    );

    openLists();

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('HTTP 500: down');
  });
});
