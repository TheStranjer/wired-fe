/**
 * Tests for the thread reply box's unsent draft (WFE-465): saved when the box
 * goes, restored over the prefill, deleted on send, and none without a target.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { ThreadInput } from './ThreadInput';
import type { AppState } from '../../state/appState';
import type { DraftShelf } from '../../state/drafts';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { memoryShelf, savedDraft } from '../../test/draftShelf';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import {
  ORIGIN,
  THREAD_ACCOUNT,
  THREAD_TARGET,
  THREAD_WINDOW,
  threadState,
  withTargetless,
} from '../../test/threadWindow';
import { DraftShelfProvider } from '../../views/DraftShelfContext';
import { LineRunnerProvider, type LineRunner } from '../../views/LineRunnerContext';
import { activeWindow } from '../../windows/model';

const KEY = THREAD_ACCOUNT.key;

/** The thread window with its target on show. */
function loaded(): AppState {
  return appReducer(threadState(true), {
    type: 'statuses',
    windowId: THREAD_WINDOW,
    statuses: [THREAD_TARGET],
    where: 'newer',
  });
}

/** The box of the active window of {@link state}, and the way to take it away. */
function show(shelf: DraftShelf, state: AppState = loaded()): () => void {
  return render(
    <DraftShelfProvider shelf={shelf}>
      <AppStateProvider initial={state}>
        <LineRunnerProvider runner={vi.fn<LineRunner>()}>
          <ThreadInput win={activeWindow(state.windows)} />
        </LineRunnerProvider>
      </AppStateProvider>
    </DraftShelfProvider>,
  ).unmount;
}

const field = (): HTMLElement => screen.getByRole('textbox', { name: 'Post text' });
const type = (value: string): void => {
  fireEvent.change(field(), { target: { value } });
};

describe('the thread box’s unsent draft', () => {
  it('is saved when the box goes and restored when it returns', () => {
    const shelf = memoryShelf();
    const leave = show(shelf);
    type('well, actually');

    leave();

    expect(shelf.find(KEY, 'reply:5')).toMatchObject({
      box: 'thread',
      to: THREAD_TARGET.account.acct,
      text: 'well, actually',
    });

    show(shelf);

    expect(field()).toHaveValue('well, actually');
    expect(screen.getByText('Restored your unsent draft.')).toBeInTheDocument();
  });

  it('is deleted when the reply goes through', async () => {
    server.use(http.post(`${ORIGIN}/api/v1/statuses`, () => HttpResponse.json(status('42'))));
    const shelf = memoryShelf();
    shelf.put(KEY, savedDraft({ context: 'reply:5', box: 'thread' }));
    show(shelf);

    fireEvent.keyDown(field(), { key: 'Enter' });

    await waitFor(() => {
      expect(screen.queryByText('Restored your unsent draft.')).not.toBeInTheDocument();
    });

    expect(shelf.list(KEY)).toStrictEqual([]);
  });

  it('waits, restoring nothing, while the target is not loaded', () => {
    const shelf = memoryShelf();
    shelf.put(KEY, savedDraft({ context: 'reply:5', box: 'thread' }));
    show(shelf, threadState());

    expect(field()).toBeDisabled();
    expect(field()).toHaveValue('');
  });

  it('keeps none for a window with no target', () => {
    const shelf = memoryShelf();
    const leave = show(shelf, withTargetless(threadState()));

    leave();

    expect(shelf.list(KEY)).toStrictEqual([]);
  });
});
