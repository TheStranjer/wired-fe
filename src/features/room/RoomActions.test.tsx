/**
 * Tests for the action bar of the room window (WFE-372): Leave runs `/part`
 * through the line runner, focusing the window first when another has the
 * focus, and a refusal prints as an error line in the window.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { JSX } from 'react';
import { type Mock, describe, expect, it, vi } from 'vitest';

import { RoomWindow } from './RoomWindow';
import type { AppState } from '../../state/appState';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { ROOM_WINDOW, roomDesk, roomSync } from '../../test/roomWindow';
import {
  type LineOutcome,
  type LineRunner,
  LineRunnerProvider,
} from '../../views/LineRunnerContext';
import { STATUS_WINDOW_ID } from '../../windows/model';

/** Shows which window has the focus. */
function Focus(): JSX.Element {
  return <output aria-label="focus">{useAppState().windows.activeId}</output>;
}

/** Renders the room window of {@link state} with a runner that answers {@link outcome}. */
function show(state: AppState, outcome: LineOutcome = { ok: true }): Mock<LineRunner> {
  const run = vi.fn<LineRunner>().mockResolvedValue(outcome);
  render(
    <AppStateProvider initial={state}>
      <LineRunnerProvider runner={run}>
        <Focus />
        <RoomWindow windowId={ROOM_WINDOW} />
      </LineRunnerProvider>
    </AppStateProvider>,
  );
  return run;
}

/** The desk of a synced room with the status window focused. */
function unfocused(): AppState {
  const state = roomDesk(roomSync({}));
  return { ...state, windows: { ...state.windows, activeId: STATUS_WINDOW_ID } };
}

describe('the Leave action of a room window', () => {
  it('is a named button in a toolbar', () => {
    show(roomDesk(roomSync({})));

    expect(
      screen
        .getByRole('toolbar', { name: 'Room actions' })
        .contains(screen.getByRole('button', { name: 'Leave this room' })),
    ).toBe(true);
  });

  it('runs /part through the line runner', async () => {
    const run = show(roomDesk(roomSync({})));

    fireEvent.click(screen.getByRole('button', { name: 'Leave this room' }));

    await waitFor(() => {
      expect(run).toHaveBeenCalledExactlyOnceWith(['/part']);
    });

    expect(screen.getByLabelText('focus')).toHaveTextContent(ROOM_WINDOW);
  });

  it('focuses a window that is not focused before running /part', async () => {
    const run = show(unfocused());

    expect(screen.getByLabelText('focus')).toHaveTextContent(STATUS_WINDOW_ID);

    fireEvent.click(screen.getByRole('button', { name: 'Leave this room' }));

    await waitFor(() => {
      expect(run).toHaveBeenCalledExactlyOnceWith(['/part']);
    });

    expect(screen.getByLabelText('focus')).toHaveTextContent(ROOM_WINDOW);
  });

  it('prints a refusal as a line of the window', async () => {
    show(roomDesk(roomSync({})), { ok: false, message: 'The server refused /part: No way' });

    fireEvent.click(screen.getByRole('button', { name: 'Leave this room' }));

    const line = await screen.findByText('The server refused /part: No way');

    expect(line).toBeInTheDocument();
  });
});
