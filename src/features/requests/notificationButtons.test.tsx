/**
 * Tests for the buttons of a follow request notification, in cards and in
 * lines, run through the real commands: accessible names, the outcome that
 * replaces them, the one line a failure prints and the selected row.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { command as accept } from '../../commands/defs/accept';
import { command as reject } from '../../commands/defs/reject';
import { dispatchInput } from '../../commands/dispatch';
import { buildRegistry } from '../../commands/registry';
import { printAction } from '../../state/appState';
import type { AppState } from '../../state/appState';
import type { NotificationLineData } from '../../state/buffer';
import { bufferFor } from '../../state/selectors';
import { DEFAULT_SETTINGS } from '../../state/settings';
import { AppStateProvider, useAppDispatch, useAppState } from '../../state/StateContext';
import { fakeCommandContext } from '../../test/commandContext';
import {
  NOTES_ID,
  REQUEST_KEY,
  fetchedBy,
  requestSession,
  serveRequests,
} from '../../test/followRequests';
import { NotificationLine } from '../../views/NotificationLine';
import { PostActionsProvider } from '../../views/PostActionsContext';

/** The card buttons' runner, over the real commands and the rendered state. */
function Commands({ children }: { readonly children: ReactNode }): JSX.Element {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const built = buildRegistry([accept, reject]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  const context = fakeCommandContext({
    registry: built.value,
    state,
    windows: state.windows,
    dispatch,
    print: (text, level) => {
      dispatch(printAction(NOTES_ID, level ?? 'info', text));
    },
  });
  const run = ({ line }: { readonly line: string }): void => {
    void dispatchInput(line, context, async () => {
      await Promise.resolve();
    });
  };
  return (
    <PostActionsProvider actions={{ linesFor: () => ({}), run }}>{children}</PostActionsProvider>
  );
}

/** Bob's request line, then every client message printed into its window. */
function Request(): JSX.Element {
  const { lines } = bufferFor(useAppState(), NOTES_ID);
  const line = lines.find(
    (entry): entry is NotificationLineData =>
      entry.kind === 'notification' && entry.notification.kind === 'follow_request',
  );
  return (
    <>
      {line === undefined ? undefined : <NotificationLine line={line} windowId={NOTES_ID} />}
      <ul>
        {lines.map((entry) =>
          entry.kind === 'system' ? <li key={entry.key}>{entry.text}</li> : undefined,
        )}
      </ul>
    </>
  );
}

/** Render the request over the session drawn at {@link density}. */
function renderRequest(density: 'cards' | 'lines', state: AppState = requestSession()): void {
  const settings = { ...DEFAULT_SETTINGS, density };
  render(
    <AppStateProvider initial={{ ...state, settings }}>
      <Commands>
        <Request />
      </Commands>
    </AppStateProvider>,
  );
}

const ACCEPT = 'Accept follow request from @bob';
const REJECT = 'Reject follow request from @bob';

describe.each(['cards', 'lines'] as const)('a follow request notification in %s', (density) => {
  it.each([
    [ACCEPT, 'accepted'],
    [REJECT, 'rejected'],
  ])('replaces the buttons once %s succeeds', async (name, outcome) => {
    serveRequests();
    renderRequest(density);

    expect(screen.getByText(/wants to follow you \[a1\]/u)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name }));

    const answered = await screen.findByText(outcome);

    expect(answered).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: ACCEPT })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: REJECT })).not.toBeInTheDocument();
  });

  it('prints one line with the error and keeps the buttons', async () => {
    serveRequests({ answer: 500 });
    renderRequest(density);

    fireEvent.click(screen.getByRole('button', { name: ACCEPT }));

    const printed = await screen.findByRole('listitem');

    expect(printed).toHaveTextContent('HTTP 500: nope');
    expect(screen.getByRole('button', { name: ACCEPT })).toBeInTheDocument();
  });

  it('marks the selected row and keeps it in view', () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });

    renderRequest(
      density,
      requestSession({ type: 'select', windowId: NOTES_ID, key: REQUEST_KEY }),
    );

    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });

    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  });
});

/** The session whose request line has no label and no known fetcher. */
function unlabelled(): { readonly state: AppState; readonly line: NotificationLineData } {
  const state = fetchedBy(null);
  const buffer = bufferFor(state, NOTES_ID);
  const line = buffer.lines.find((entry) => entry.key === REQUEST_KEY);
  if (line?.kind !== 'notification') {
    throw new Error('no request line');
  }
  const bare = { ...buffer, labels: { ...buffer.labels, byId: new Map<string, string>() } };
  return { state: { ...state, buffers: new Map(state.buffers).set(NOTES_ID, bare) }, line };
}

describe('a follow request line its window cannot label', () => {
  it('names the request by handle, as the window’s account', () => {
    const { state, line } = unlabelled();
    const run = vi.fn();

    render(
      <AppStateProvider initial={state}>
        <PostActionsProvider actions={{ linesFor: () => ({}), run }}>
          <NotificationLine line={line} windowId={NOTES_ID} />
        </PostActionsProvider>
      </AppStateProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: ACCEPT }));

    expect(run).toHaveBeenCalledWith({ line: '/accept @bob', prefill: false });
  });
});
