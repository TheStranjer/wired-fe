/**
 * Tests for the drafts window (WFE-465): its rows and their ages, Open and
 * Discard, the refusal line, and the window kind.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import type { AppState } from '../../state/appState';
import type { DraftShelf } from '../../state/drafts';
import { draftsWindowOpen } from '../../state/draftsWindow';
import { appReducer } from '../../state/reducer';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { memoryShelf, savedDraft } from '../../test/draftShelf';
import { THREAD_ACCOUNT, serveThread, threadState } from '../../test/threadWindow';
import { DraftShelfProvider } from '../../views/DraftShelfContext';
import { activeWindow } from '../../windows/model';

const KEY = THREAD_ACCOUNT.key;

/** The state with the drafts window open and active. */
function listing(): AppState {
  return appReducer(threadState(), { type: 'windows', action: draftsWindowOpen(THREAD_ACCOUNT) });
}

/** The active window's kind, beside the list. */
function Active(): JSX.Element {
  return <output>{activeWindow(useAppState().windows).ref.kind}</output>;
}

/** The drafts window over {@link shelf}. */
function show(shelf: DraftShelf, windowId: string = listing().windows.activeId): void {
  render(
    <DraftShelfProvider shelf={shelf}>
      <AppStateProvider initial={listing()}>
        <windowKind.Component windowId={windowId} />
        <Active />
      </AppStateProvider>
    </DraftShelfProvider>,
  );
}

const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};

describe('the drafts window', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('lists each context newest first, with an excerpt and an age that moves', () => {
    vi.useFakeTimers();
    const shelf = memoryShelf();
    const contexts = [
      { context: 'new', text: 'x'.repeat(100) },
      { context: 'reply:5', to: 'alice' },
      { context: 'quote:5', to: 'bob' },
      { context: 'dm:carol', to: 'carol' },
      { context: 'edit:5' },
      { context: 'unreadable' },
    ];
    for (const draft of contexts) {
      shelf.put(KEY, savedDraft(draft));
      vi.advanceTimersByTime(1);
    }
    show(shelf);
    const list = screen.getByRole('list', { name: 'Unsent drafts' });
    const rows = within(list).getAllByRole('listitem');

    expect(rows.map((row) => row.firstChild?.textContent)).toStrictEqual([
      'New post',
      'Edit of your post',
      'Message to @carol',
      "Quote of @bob's post",
      'Reply to @alice',
      'New post',
    ]);
    expect(rows[5]).toHaveTextContent('x'.repeat(80));
    expect(rows[5]).not.toHaveTextContent('x'.repeat(81));

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(rows[0]).toHaveTextContent('1m ago');
  });

  it('discards a draft, leaving the empty notice', () => {
    const shelf = memoryShelf();
    shelf.put(KEY, savedDraft());
    show(shelf);

    press('Discard draft: New post');

    expect(shelf.list(KEY)).toStrictEqual([]);
    expect(screen.getByText('No unsent drafts.')).toBeInTheDocument();
  });

  it('opens the box of a draft', async () => {
    const shelf = memoryShelf();
    shelf.put(KEY, savedDraft());
    show(shelf);

    await act(async () => {
      press('Open draft: New post');
      await Promise.resolve();
    });

    expect(screen.getByRole('status')).toHaveTextContent('composer');
  });

  it('shows why a box could not be opened', async () => {
    serveThread({ status: true });
    const shelf = memoryShelf();
    shelf.put(KEY, savedDraft({ context: 'reply:5', to: 'alice' }));
    show(shelf);

    press('Open draft: Reply to @alice');

    const refusal = await screen.findByText(/Record not found/u);

    expect(refusal).toBeInTheDocument();
  });

  it('shows nothing for a window that is not there', () => {
    show(memoryShelf(), 'gone');

    expect(screen.queryByText('No unsent drafts.')).not.toBeInTheDocument();
  });

  it('is the drafts kind, named in the window list', () => {
    expect(windowKind.kind).toBe('drafts');
    expect(windowKind.topic(activeWindow(listing().windows), listing())).toBe('unsent drafts');
  });
});
