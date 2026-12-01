/**
 * Tests for the room window of an upgraded room (WFE-412): a header notice
 * says it was replaced and its button runs `/join <new room> via <server of
 * the tombstone's sender>` through the line runner, the tombstone line's text
 * does the same, a refusal prints in the window, and a room without a
 * tombstone shows neither.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { JSX } from 'react';
import { type Mock, describe, expect, it, vi } from 'vitest';

import { RoomWindow } from './RoomWindow';
import type { AppState } from '../../state/appState';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { ROOM_WINDOW, roomDesk, roomSync, stateEvent } from '../../test/roomWindow';
import {
  type LineOutcome,
  type LineRunner,
  LineRunnerProvider,
} from '../../views/LineRunnerContext';
import { STATUS_WINDOW_ID } from '../../windows/model';

const JOIN = '/join !new:wired.example via wired.example';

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

/** The desk of a room its owner upgraded to {@link replacement}. */
function replacedDesk(
  replacement: Record<string, unknown> = { replacement_room: '!new:wired.example' },
) {
  const tombstone = stateEvent('$t', 'm.room.tombstone', { body: 'Moved', ...replacement });
  return roomDesk(roomSync({ timeline: [tombstone] }));
}

describe('the notice of a replaced room', () => {
  it('says the room has been replaced, with a button that joins the new room', () => {
    show(replacedDesk());

    expect(screen.getByText('This room has been replaced')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Join the new room' })).toBeVisible();
  });

  it('runs /join through the line runner, via the server of the tombstone sender', async () => {
    const run = show(replacedDesk());

    fireEvent.click(screen.getByRole('button', { name: 'Join the new room' }));

    await waitFor(() => {
      expect(run).toHaveBeenCalledExactlyOnceWith([JOIN]);
    });
  });

  it('focuses a window that is not focused before it joins', async () => {
    const state = replacedDesk();
    const run = show({ ...state, windows: { ...state.windows, activeId: STATUS_WINDOW_ID } });

    fireEvent.click(screen.getByRole('button', { name: 'Join the new room' }));

    await waitFor(() => {
      expect(run).toHaveBeenCalledExactlyOnceWith([JOIN]);
    });

    expect(screen.getByLabelText('focus')).toHaveTextContent(ROOM_WINDOW);
  });

  it('prints a refusal as a line of the window', async () => {
    show(replacedDesk(), { ok: false, message: 'Could not join !new:wired.example' });

    fireEvent.click(screen.getByRole('button', { name: 'Join the new room' }));

    const line = await screen.findByText('Could not join !new:wired.example');

    expect(line).toBeVisible();
  });

  it('is not there for a room that was not replaced', () => {
    show(roomDesk(roomSync({})));

    expect(screen.queryByText('This room has been replaced')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Join the new room' })).toBeNull();
  });
});

describe('the tombstone line of a replaced room', () => {
  it('is a button that runs the same /join line', async () => {
    const run = show(replacedDesk());

    fireEvent.click(
      screen.getByRole('button', { name: /This room was replaced\. Join the new room: !new/ }),
    );

    await waitFor(() => {
      expect(run).toHaveBeenCalledExactlyOnceWith([JOIN]);
    });
  });

  it('is plain text when the tombstone names no room', () => {
    show(replacedDesk({ replacement_room: undefined }));

    expect(screen.getByText(/\* This room was replaced$/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /This room was replaced/ })).toBeNull();
  });
});
