/**
 * Tests for lists in the running shell: `/list ` completes the titles,
 * `Ctrl+B l` opens the lists window, and `/list delete` raises the question
 * whose answer deletes. Startup is mocked; it has its own tests.
 */
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Root } from './Root';
import { AppStateProvider } from '../state/StateContext';
import { listContext } from '../test/listCommands';
import { LIST_ORIGIN, serveLists } from '../test/listServer';
import { server } from '../test/server';

vi.mock(import('./startup'), () => ({ runStartup: vi.fn() }));

let log: string[] = [];

/** Serves the lists, with a fresh log, and what the shell reads around them. */
function serve(): void {
  log = serveLists();
  server.use(
    http.get(`${LIST_ORIGIN}/api/v1/timelines/home`, () => HttpResponse.json([])),
    http.get(`${LIST_ORIGIN}/api/v1/notifications`, () => HttpResponse.json([])),
    http.get(`${LIST_ORIGIN}/api/v1/custom_emojis`, () => HttpResponse.json([])),
  );
}

/** The command line. */
function line(): HTMLElement {
  return screen.getByRole('combobox', { name: 'Command line' });
}

/** Shows {@link text} on the command line, as typing it would. */
function type(text: string): void {
  fireEvent.change(line(), { target: { value: text } });
}

/** Renders the shell signed in, with the command line focused. */
function renderRoot(): void {
  render(
    <AppStateProvider initial={listContext().state}>
      <Root />
    </AppStateProvider>,
  );
  act(() => {
    line().focus();
  });
}

describe('lists in the shell', () => {
  beforeEach(serve);

  it('completes a title after /list', async () => {
    renderRoot();

    await waitFor(() => {
      type('/list Wo');
      fireEvent.keyDown(line(), { key: 'Tab' });

      expect(line()).toHaveValue('/list Work ');
    });
  });

  it('opens the lists window with Ctrl+B l', async () => {
    renderRoot();

    fireEvent.keyDown(line(), { key: 'b', ctrlKey: true });
    fireEvent.keyDown(line(), { key: 'l' });

    const lists = await screen.findByRole('region', { name: 'Lists' });

    expect(lists).toBeInTheDocument();
  });

  it('asks before /list delete deletes', async () => {
    renderRoot();

    type('/list delete Work');
    fireEvent.keyDown(line(), { key: 'Enter' });
    const dialog = await screen.findByRole('dialog', { name: 'Delete list Work?' });

    expect(log).toStrictEqual([]);

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(log).toStrictEqual(['DELETE /api/v1/lists/8']);
    });
  });
});
