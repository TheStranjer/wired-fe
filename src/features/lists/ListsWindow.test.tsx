/**
 * Tests for the lists window: the account's lists, opening one, making and
 * renaming them, deleting after the question, and what it says when there is
 * nothing to show.
 */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';

import { windowKind } from './windowKind';
import { keyOf } from '../../test/accountWindows';
import { listSession, renderListDesk } from '../../test/listDesk';
import { LIST_ORIGIN, serveLists } from '../../test/listServer';
import { server } from '../../test/server';
import { LineRunnerProvider } from '../../views/LineRunnerContext';
import { ListDeleteDialog } from '../../views/ListDeleteDialog';
import { activeWindow, type WindowRef, windowId } from '../../windows/model';

const REF: WindowRef = { kind: 'lists', accountKey: keyOf(1), target: null };

let log: string[] = [];

/** Draws the lists window of lain, as the window with {@link id}. */
function renderLists(id: string = windowId(REF)): void {
  const state = listSession({
    type: 'windows',
    action: { type: 'open', ref: REF, title: 'lists' },
  });
  renderListDesk(state, ({ run, ask }) => (
    <LineRunnerProvider runner={run}>
      <windowKind.Component windowId={id} />
      {ask === null ? null : <ListDeleteDialog ask={ask} />}
    </LineRunnerProvider>
  ));
}

/** The button named {@link name}, once it is there. */
async function press(name: string): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name }));
}

/** Types {@link value} into the textbox named {@link name}. */
function fill(name: string, value: string): void {
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
}

/** The output the desk labels {@link name}. */
function probe(name: string): HTMLElement {
  return screen.getByRole('status', { name });
}

/** The row of lists, as text. */
function rows(): string {
  return screen.getByRole('list', { name: 'Lists' }).textContent;
}

describe('the lists window', () => {
  beforeEach(() => {
    log = serveLists();
  });

  it('is titled by its window', () => {
    const state = listSession();
    const win = activeWindow(state.windows);

    expect(windowKind.topic(win, state)).toBe(win.title);
  });

  it('says it is loading, then shows every list and opens one', async () => {
    renderLists();

    expect(screen.getByText('Loading…')).toBeInTheDocument();

    await press('Open Close Friends');

    await waitFor(() => {
      expect(probe('windows')).toHaveTextContent('list · Close Friends');
    });

    expect(rows()).toContain('Work');
  });

  it('makes a list with the replies picked, and nothing for a blank title', async () => {
    renderLists();
    await screen.findByRole('list', { name: 'Lists' });

    await press('Create');
    fill('Title of the new list', ' Night Owls ');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'none' } });
    await press('Create');

    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: 'Title of the new list' })).toHaveValue('');
    });

    expect(log).toStrictEqual([
      'POST /api/v1/lists {"title":"Night Owls","replies_policy":"none"}',
    ]);
    expect(rows()).toContain('Night Owls');
  });

  it('renames in the row, and cancels without asking the server', async () => {
    renderLists();

    await press('Rename Work');
    await press('Cancel');
    await press('Rename Work');
    fill('New title of Work', '  ');
    await press('Save');
    fill('New title of Work', 'Kin');
    await press('Save');

    await screen.findByRole('button', { name: 'Open Kin' });

    expect(log).toStrictEqual(['PUT /api/v1/lists/8 {"title":"Kin"}']);
  });

  it('keeps the rename field when the server refuses the title', async () => {
    server.use(
      http.put(`${LIST_ORIGIN}/api/v1/lists/8`, () =>
        HttpResponse.json({ error: 'Taken' }, { status: 422 }),
      ),
    );
    renderLists();

    await press('Rename Work');
    fill('New title of Work', 'Kin');
    await press('Save');

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('HTTP 422: Taken');
    expect(screen.getByRole('textbox', { name: 'New title of Work' })).toHaveValue('Kin');
  });

  it('deletes only after the question is confirmed', async () => {
    renderLists();

    await press('Delete Work');
    const first = await screen.findByRole('dialog', { name: 'Delete list Work?' });
    fireEvent.click(within(first).getByRole('button', { name: 'Cancel' }));
    await press('Open Work');
    await waitFor(() => {
      expect(probe('windows')).toHaveTextContent('list · Work');
    });
    await press('Delete Work');
    const second = await screen.findByRole('dialog', { name: 'Delete list Work?' });
    fireEvent.click(within(second).getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(probe('printed')).toHaveTextContent('deleted the list Work');
    });

    expect(log).toStrictEqual(['DELETE /api/v1/lists/8']);
    expect(rows()).not.toContain('Work');
    expect(probe('windows')).not.toHaveTextContent('list · Work');
  });

  it('prints why a delete was refused and keeps the list', async () => {
    server.use(
      http.delete(`${LIST_ORIGIN}/api/v1/lists/8`, () =>
        HttpResponse.json({ error: 'No' }, { status: 500 }),
      ),
    );
    renderLists();

    await press('Delete Work');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(probe('printed')).toHaveTextContent('HTTP 500: No');
    });

    expect(rows()).toContain('Work');
  });

  it('shows why a button’s command was refused', async () => {
    server.use(
      http.post(`${LIST_ORIGIN}/api/v1/lists`, () =>
        HttpResponse.json({ error: 'Too many' }, { status: 422 }),
      ),
    );
    renderLists();
    await screen.findByRole('list', { name: 'Lists' });

    fill('Title of the new list', 'Kin');
    await press('Create');

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('HTTP 422: Too many');
    expect(screen.getByRole('textbox', { name: 'Title of the new list' })).toHaveValue('Kin');
  });

  it('says there are no lists', async () => {
    server.use(http.get(`${LIST_ORIGIN}/api/v1/lists`, () => HttpResponse.json([])));
    renderLists();

    const note = await screen.findByText('No lists yet');

    expect(note).toBeInTheDocument();
  });

  it('says why the lists could not be read', async () => {
    server.use(
      http.get(`${LIST_ORIGIN}/api/v1/lists`, () =>
        HttpResponse.json({ error: 'down' }, { status: 500 }),
      ),
    );
    renderLists();

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent('HTTP 500: down');
    expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
  });

  it('says when the window has no account', () => {
    renderLists('gone');

    expect(screen.getByText('No account for this window')).toBeInTheDocument();
  });
});
