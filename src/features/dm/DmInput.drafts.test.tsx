/**
 * Tests for the DM box's unsent draft (WFE-465): saved when the box goes,
 * restored, deleted on send and on Discard, and none without a recipient.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { DmInput } from './DmInput';
import type { AppState } from '../../state/appState';
import type { DraftShelf } from '../../state/drafts';
import { AppStateProvider } from '../../state/StateContext';
import { ALICE_THREAD, ORIGIN, dmState, showing, withTargetless } from '../../test/dmWindow';
import { memoryShelf, savedDraft } from '../../test/draftShelf';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import { DraftShelfProvider } from '../../views/DraftShelfContext';
import { activeWindow } from '../../windows/model';

const CONTEXT = 'dm:alice@other.example';
const POLL = { options: ['yes', 'no'], expiresIn: 3600, multiple: false };

/** The box of the active window of {@link state}, and the way to take it away. */
function show(shelf: DraftShelf, state: AppState = dmState()): () => void {
  return render(
    <DraftShelfProvider shelf={shelf}>
      <AppStateProvider initial={state}>
        <DmInput win={activeWindow(state.windows)} />
      </AppStateProvider>
    </DraftShelfProvider>,
  ).unmount;
}

/** lain's key, the account of the DM window. */
const key = (): string => activeWindow(dmState().windows).ref.accountKey ?? '';
const field = (): HTMLElement => screen.getByRole('textbox', { name: 'Post text' });
const type = (value: string): void => {
  fireEvent.change(field(), { target: { value } });
};

describe('the DM box’s unsent draft', () => {
  it('is saved when the box goes and restored when it returns', () => {
    const shelf = memoryShelf();
    const leave = show(shelf);
    type('later');

    leave();

    expect(shelf.find(key(), CONTEXT)).toMatchObject({ box: 'dm', to: 'alice@other.example' });

    show(shelf);

    expect(field()).toHaveValue('later');
    expect(screen.getByText('Restored your unsent draft.')).toBeInTheDocument();
  });

  it('is saved when the page goes away, remembering lost attachments', () => {
    const shelf = memoryShelf();
    shelf.put(key(), savedDraft({ context: CONTEXT, box: 'dm', hadMedia: true }));
    show(shelf);

    expect(screen.getByText("Attachments weren't kept.")).toBeInTheDocument();

    type('more');
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });

    expect(shelf.find(key(), CONTEXT)).toMatchObject({ text: 'more', hadMedia: true });
  });

  it('empties and goes on Discard, showing a restored poll first', () => {
    const shelf = memoryShelf();
    shelf.put(key(), savedDraft({ context: CONTEXT, box: 'dm', poll: POLL }));
    show(shelf);

    expect(screen.getByDisplayValue('yes')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));

    expect(field()).toHaveValue('');
    expect(screen.queryByDisplayValue('yes')).not.toBeInTheDocument();
    expect(shelf.list(key())).toStrictEqual([]);
  });

  it('is deleted when the message goes through', async () => {
    server.use(
      http.post(`${ORIGIN}/api/v1/statuses`, () =>
        HttpResponse.json(status('42', { visibility: 'direct' })),
      ),
    );
    const shelf = memoryShelf();
    shelf.put(key(), savedDraft({ context: CONTEXT, box: 'dm' }));
    show(shelf, showing(dmState(), ALICE_THREAD.toReversed()));

    fireEvent.keyDown(field(), { key: 'Enter' });

    await waitFor(() => {
      expect(field()).toHaveValue('');
    });

    expect(shelf.list(key())).toStrictEqual([]);
  });

  it('keeps none for a window with nobody to write to', () => {
    const shelf = memoryShelf();
    const leave = show(shelf, withTargetless(dmState()));
    type('into the void');

    leave();

    expect(shelf.list(key())).toStrictEqual([]);
  });
});
