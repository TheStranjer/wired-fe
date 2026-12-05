/**
 * Tests for the feed editor's lists of one account (decision 14): the menu of
 * lists with those read ticked, chips named by title with `[x]`, what it says
 * with nothing to offer, and a ticked list saved as a `/feed` line.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { useState } from 'react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { type EditorDraft, draftOf } from './editorDraft';
import { LAIN, QUIET, editorSession, editorWindowId } from './editorSession';
import { FeedEditorWindow } from './FeedEditorWindow';
import { ListEditor } from './ListEditor';
import { AppStateProvider } from '../../state/StateContext';
import { LIST_ORIGIN, serveLists } from '../../test/listServer';
import { renderWithLines } from '../../test/liveLines';
import { server } from '../../test/server';
import { LineRunnerProvider } from '../../views/LineRunnerContext';

/** A draft reading lain's list 7. */
const READING: EditorDraft = {
  name: 'f',
  sources: [{ accountKey: LAIN.key, source: 'list:7' }],
};

/** A list picker of lain over a draft it changes. */
function Host({ initial }: { readonly initial: EditorDraft }): JSX.Element {
  const [draft, setDraft] = useState(initial);
  return (
    <>
      <ListEditor account={LAIN} draft={draft} onChange={setDraft} />
      <output aria-label="draft">{draft.sources.map((ref) => ref.source).join(' ')}</output>
    </>
  );
}

/** Draws the picker. */
function renderPicker(initial: EditorDraft = draftOf(null)): void {
  render(
    <AppStateProvider initial={editorSession(null)}>
      <Host initial={initial} />
    </AppStateProvider>,
  );
}

/** Opens the menu of lain's lists. */
function openMenu(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Add list of @lain@wired.example' }));
}

describe(ListEditor, () => {
  it('ticks a list into the draft and shows its chip, which takes it off', async () => {
    serveLists();
    renderPicker();
    openMenu();

    expect(screen.getByRole('menuitem', { name: 'Loading…' })).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Work' }));

    expect(screen.getByLabelText('draft')).toHaveTextContent('list:8');

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove list Work of @lain@wired.example' }),
    );

    expect(screen.getByLabelText('draft')).toBeEmptyDOMElement();
  });

  it('names a read list by its id until the lists arrive, then by title', async () => {
    serveLists();
    renderPicker(READING);

    expect(
      screen.getByRole('button', { name: 'Remove list list:7 of @lain@wired.example' }),
    ).toBeInTheDocument();

    const named = await screen.findByRole('button', {
      name: 'Remove list Close Friends of @lain@wired.example',
    });

    expect(named).toBeInTheDocument();

    openMenu();

    expect(screen.getByRole('menuitemcheckbox', { name: 'Close Friends' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('says there are no lists', async () => {
    server.use(http.get(`${LIST_ORIGIN}/api/v1/lists`, () => HttpResponse.json([])));
    renderPicker();
    openMenu();

    const note = await screen.findByRole('menuitem', { name: 'No lists yet' });

    expect(note).toBeInTheDocument();
  });

  it('says why the lists could not be read', async () => {
    server.use(
      http.get(`${LIST_ORIGIN}/api/v1/lists`, () =>
        HttpResponse.json({ error: 'down' }, { status: 500 }),
      ),
    );
    renderPicker();
    openMenu();

    const note = await screen.findByRole('menuitem', { name: 'HTTP 500: down' });

    expect(note).toBeInTheDocument();
  });

  it('saves a ticked list as a /feed line of the whole editor', async () => {
    serveLists();
    const spy = renderWithLines(editorSession(QUIET), (run) => (
      <LineRunnerProvider runner={run}>
        <FeedEditorWindow windowId={editorWindowId(QUIET)} />
      </LineRunnerProvider>
    ));
    openMenu();
    fireEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Close Friends' }));

    fireEvent.click(screen.getByRole('button', { name: '[ save ]' }));

    const saved = await screen.findByText('Saved');

    expect(saved).toBeInTheDocument();
    expect(spy).toHaveBeenCalledExactlyOnceWith(['/feed add quiet @lain@wired.example:list:7']);
  });
});
