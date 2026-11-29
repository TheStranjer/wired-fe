/**
 * Tests for the member count in the room window's header (WFE-379): the joined
 * members counted, singular and plural, and a click on it opening the room's
 * members window the way a click on a nick places a window (the primary
 * button as the kind's default, the middle button hidden); nothing before the
 * room is synced.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it } from 'vitest';

import { RoomWindow } from './RoomWindow';
import type { AppState } from '../../state/appState';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import { MEMBERS_WINDOW, memberEvent } from '../../test/roomMembersDesk';
import { ME, ROOM_WINDOW, roomDesk, roomSync } from '../../test/roomWindow';

/** The ids of the open windows, as a list. */
function Windows(): JSX.Element {
  const { windows } = useAppState().windows;
  return (
    <ul aria-label="windows">
      {windows.map((win) => (
        <li key={win.id}>{win.id}</li>
      ))}
    </ul>
  );
}

/** The room window of {@link state} beside the list of windows. */
function show(state: AppState): void {
  render(
    <AppStateProvider initial={state}>
      <Windows />
      <RoomWindow windowId={ROOM_WINDOW} />
    </AppStateProvider>,
  );
}

describe('the member count of a room window', () => {
  it('counts the joined members, not the invited', () => {
    show(
      roomDesk(
        roomSync({
          state: [
            memberEvent(ME, 'join'),
            memberEvent('@b:wired.example', 'join'),
            memberEvent('@c:wired.example', 'invite'),
          ],
        }),
      ),
    );

    expect(screen.getByRole('button', { name: '2 members' })).toBeInTheDocument();
  });

  it('says one member in the singular', () => {
    show(roomDesk(roomSync({ state: [memberEvent(ME, 'join')] })));

    expect(screen.getByRole('button', { name: '1 member' })).toBeInTheDocument();
  });

  it('opens the members window of the room when clicked', () => {
    show(roomDesk(roomSync({ state: [memberEvent(ME, 'join')] })));

    fireEvent.click(screen.getByRole('button', { name: '1 member' }));

    expect(screen.getByRole('list', { name: 'windows' })).toHaveTextContent(MEMBERS_WINDOW);
  });

  it('opens it hidden on a middle click, and ignores the other auxiliary buttons', () => {
    show(roomDesk(roomSync({ state: [memberEvent(ME, 'join')] })));
    const button = screen.getByRole('button', { name: '1 member' });

    fireEvent(button, new MouseEvent('auxclick', { bubbles: true, button: 2 }));

    expect(screen.getByRole('list', { name: 'windows' })).not.toHaveTextContent(MEMBERS_WINDOW);

    fireEvent(button, new MouseEvent('auxclick', { bubbles: true, button: 1 }));

    expect(screen.getByRole('list', { name: 'windows' })).toHaveTextContent(MEMBERS_WINDOW);
  });

  it('shows no count before the room is synced', () => {
    show(roomDesk());

    expect(screen.queryByRole('button', { name: /member/ })).toBeNull();
  });
});
