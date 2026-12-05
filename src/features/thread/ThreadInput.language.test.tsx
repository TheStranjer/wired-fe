/**
 * Tests for the post language of a thread window's box (WFE-467): it starts as
 * the answered post's, a pick is sent and stays with the box after the send, the
 * unsent draft keeps it, and a box still loading offers none.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { ThreadInput } from './ThreadInput';
import type { AppState } from '../../state/appState';
import type { DraftShelf } from '../../state/drafts';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import { memoryShelf } from '../../test/draftShelf';
import { status } from '../../test/fixtures';
import { server } from '../../test/server';
import {
  ORIGIN,
  THREAD_ACCOUNT,
  THREAD_TARGET,
  THREAD_WINDOW,
  threadState,
} from '../../test/threadWindow';
import { DraftShelfProvider } from '../../views/DraftShelfContext';
import { LineRunnerProvider, type LineRunner } from '../../views/LineRunnerContext';

/** The thread window with a Japanese target on show. */
function japanese(): AppState {
  return appReducer(threadState(true), {
    type: 'statuses',
    windowId: THREAD_WINDOW,
    statuses: [{ ...THREAD_TARGET, language: 'ja' }],
    where: 'newer',
  });
}

/** The thread window's box over {@link state}, and the way to take it away. */
function renderBox(state: AppState, shelf: DraftShelf = memoryShelf()): () => void {
  const win = state.windows.windows.find((candidate) => candidate.id === THREAD_WINDOW);
  if (win === undefined) {
    throw new Error('the thread window is not open');
  }
  return render(
    <DraftShelfProvider shelf={shelf}>
      <AppStateProvider initial={state}>
        <LineRunnerProvider runner={vi.fn<LineRunner>()}>
          <ThreadInput win={win} />
        </LineRunnerProvider>
      </AppStateProvider>
    </DraftShelfProvider>,
  ).unmount;
}

/** The language of every create sent. */
function serveCreate(): unknown[] {
  const languages: unknown[] = [];
  server.use(
    http.post(`${ORIGIN}/api/v1/statuses`, async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      languages.push(body['language']);
      return HttpResponse.json(status('42'));
    }),
  );
  return languages;
}

/** The box's textarea. */
function field(): HTMLElement {
  return screen.getByRole('textbox', { name: 'Post text' });
}

/** Type into the box, press Enter and wait for it to empty. */
async function send(): Promise<void> {
  fireEvent.change(field(), { target: { value: 'hi' } });
  fireEvent.keyDown(field(), { key: 'Enter' });
  await waitFor(() => {
    expect(field()).toHaveValue('');
  });
}

describe('the thread box’s post language', () => {
  it('answers in the post’s language, then in the pick, which stays with the box', async () => {
    const languages = serveCreate();
    renderBox(japanese());
    await send();
    fireEvent.click(screen.getByRole('button', { name: 'Post language: Japanese, ja' }));
    fireEvent.click(screen.getByText('de — German'));
    await send();
    await send();

    expect(languages).toStrictEqual(['ja', 'de', 'de']);
    expect(screen.getByRole('button', { name: 'Post language: German, de' })).toBeInTheDocument();
  });

  it('keeps the pick in the unsent draft and restores it', () => {
    const shelf = memoryShelf();
    const leave = renderBox(japanese(), shelf);
    fireEvent.change(field(), { target: { value: 'later' } });
    fireEvent.click(screen.getByRole('button', { name: 'Post language: Japanese, ja' }));
    fireEvent.click(screen.getByText('de — German'));

    leave();

    expect(shelf.find(THREAD_ACCOUNT.key, 'reply:5')).toMatchObject({ language: 'de' });

    renderBox(japanese(), shelf);

    expect(screen.getByRole('button', { name: 'Post language: German, de' })).toBeInTheDocument();
  });

  it('offers no picker while the post is not on show', () => {
    renderBox(threadState());

    expect(screen.queryByRole('button', { name: /^Post language/u })).not.toBeInTheDocument();
  });
});
