/**
 * Tests for the composer's unsent draft (WFE-465), with the shell's keeper
 * (useComposerDrafts) mounted: saved on close and on page hide, restored on
 * reopen, deleted on send and on Discard, with a note for lost attachments.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { LAIN, WIRED, openedComposer } from './composerSession';
import { ComposerWindow } from './ComposerWindow';
import { composerWindowOpen } from '../../state/composerWindow';
import type { DraftShelf } from '../../state/drafts';
import { AppStateProvider, useAppDispatch, useAppState } from '../../state/StateContext';
import { memoryShelf, savedDraft } from '../../test/draftShelf';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import { DraftShelfProvider } from '../../views/DraftShelfContext';
import { useComposerDrafts } from '../../views/useComposerDrafts';

/** The open composers, with buttons to close the active one and open another. */
function Shell(): JSX.Element {
  useComposerDrafts();
  const { windows } = useAppState();
  const dispatch = useAppDispatch();
  const composers = windows.windows.filter((win) => win.ref.kind === 'composer');
  return (
    <>
      <button
        onClick={() => {
          dispatch({ type: 'windows', action: { type: 'close', id: windows.activeId } });
        }}
        type="button"
      >
        close it
      </button>
      <button
        onClick={() => {
          dispatch({ type: 'windows', action: composerWindowOpen(LAIN, windows.windows) });
        }}
        type="button"
      >
        open one
      </button>
      {composers.map((win) => (
        <ComposerWindow key={win.id} windowId={win.id} />
      ))}
    </>
  );
}

/** The shell over a composer, keeping drafts on {@link shelf}. */
function show(shelf: DraftShelf): () => void {
  return render(
    <DraftShelfProvider shelf={shelf}>
      <AppStateProvider initial={openedComposer()}>
        <Shell />
      </AppStateProvider>
    </DraftShelfProvider>,
  ).unmount;
}

const field = (): HTMLElement => screen.getByRole('textbox', { name: 'Post text' });
const press = (name: string): void => {
  fireEvent.click(screen.getByRole('button', { name }));
};
const type = (value: string): void => {
  fireEvent.change(field(), { target: { value } });
};

describe('the composer’s unsent draft', () => {
  it('is saved when the composer closes and restored when one opens again', () => {
    const shelf = memoryShelf();
    show(shelf);
    type('later');

    press('close it');

    expect(shelf.find(LAIN.key, 'new')?.text).toBe('later');

    press('open one');

    expect(field()).toHaveValue('later');
    expect(screen.getByText('Restored your unsent draft.')).toBeInTheDocument();
    expect(screen.queryByText("Attachments weren't kept.")).not.toBeInTheDocument();
  });

  it('goes back to the prefill and is deleted on Discard, noting lost media', () => {
    const shelf = memoryShelf();
    shelf.put(LAIN.key, savedDraft({ hadMedia: true }));
    show(shelf);

    expect(screen.getByText("Attachments weren't kept.")).toBeInTheDocument();

    press('Discard');

    expect(field()).toHaveValue('');
    expect(shelf.list(LAIN.key)).toStrictEqual([]);
    expect(screen.queryByText('Restored your unsent draft.')).not.toBeInTheDocument();
  });

  it('is deleted when the post goes through', async () => {
    server.use(http.post(`${WIRED}/api/v1/statuses`, () => HttpResponse.json(status('9'))));
    const shelf = memoryShelf();
    shelf.put(LAIN.key, savedDraft());
    show(shelf);

    press('[ send ]');
    await screen.findByText(/Posted as @lain/u);
    press('close it');

    expect(shelf.list(LAIN.key)).toStrictEqual([]);
  });

  it('is saved when the page goes away, and not after the shell does', () => {
    const shelf = memoryShelf();
    const unmount = show(shelf);
    type('going');

    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });

    expect(shelf.find(LAIN.key, 'new')?.text).toBe('going');

    unmount();
    shelf.remove(LAIN.key, 'new');
    window.dispatchEvent(new Event('pagehide'));

    expect(shelf.list(LAIN.key)).toStrictEqual([]);
  });
});
