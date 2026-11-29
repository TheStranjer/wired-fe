/**
 * Tests for the room window (WFE-367): a log region named after the room, its
 * timeline as lines in IRC density with the per-window `density` override,
 * the window retitled to the room's display name, the loading line of a room
 * not yet synced, the gap marker, and the empty log of a window that is not
 * open.
 */
import { render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { RoomWindow } from './RoomWindow';
import { type AppState, printAction } from '../../state/appState';
import { fromSnapshot, toSnapshot } from '../../state/deskSnapshot';
import { appReducer } from '../../state/reducer';
import { AppStateProvider, useAppState } from '../../state/StateContext';
import {
  ACCOUNT,
  ROOM_WINDOW,
  roomDesk,
  roomSync,
  stateEvent,
  textEvent,
} from '../../test/roomWindow';

vi.mock(
  import('../../api/matrix/readMarkers'),
  async () => await import('../../test/readMarkersMock'),
);

/** The title of the room window, as the app state holds it. */
function Title(): JSX.Element {
  const win = useAppState().windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
  return <h1>{win?.title}</h1>;
}

/** The room window of {@link state} beside its title. */
function show(state: AppState, windowId = ROOM_WINDOW): void {
  render(
    <AppStateProvider initial={state}>
      <Title />
      <RoomWindow windowId={windowId} />
    </AppStateProvider>,
  );
}

const NAME = stateEvent('$n', 'm.room.name', { name: 'the wired' });

describe(RoomWindow, () => {
  it('names the log after the room and retitles the window to the room name', () => {
    show(roomDesk(roomSync({ state: [NAME], timeline: [textEvent('$1', 'hello')] })));

    expect(screen.getByRole('log', { name: 'the wired' })).toHaveTextContent('hello');
    expect(screen.getByRole('heading')).toHaveTextContent('the wired');
  });

  it('retitles a restored window saved under an old room name from the synced name', () => {
    const synced = roomDesk(roomSync({ state: [NAME] }));
    const old = appReducer(synced, {
      type: 'windows',
      action: { type: 'retitle', id: ROOM_WINDOW, title: 'the old name' },
    });
    const restored = appReducer(synced, {
      type: 'restore',
      ...fromSnapshot(toSnapshot(old, 1), [ACCOUNT]),
    });

    expect(restored.windows.windows.find((win) => win.id === ROOM_WINDOW)?.title).toBe(
      'the old name',
    );

    show(restored);

    expect(screen.getByRole('heading')).toHaveTextContent('the wired');
  });

  it('shows the timeline as IRC lines, oldest first, with state lines muted between', () => {
    show(
      roomDesk(
        roomSync({
          timeline: [
            textEvent('$1', 'first'),
            stateEvent('$t', 'm.room.topic', { topic: 'serial' }),
            textEvent('$2', 'second'),
          ],
        }),
      ),
    );

    const log = screen.getByRole('log');

    expect(log).toHaveTextContent(/first.*set the topic.*second/s);
    expect(screen.queryByRole('article')).toBeNull();
  });

  it('shows each line as a card when the window overrides its density', () => {
    const desk = roomDesk(roomSync({ timeline: [textEvent('$1', 'hello')] }));
    const carded = {
      ...desk,
      windows: {
        ...desk.windows,
        windows: desk.windows.windows.map((win) =>
          win.id === ROOM_WINDOW ? { ...win, display: { density: 'cards' as const } } : win,
        ),
      },
    };

    show(carded);

    expect(screen.getByRole('article')).toHaveTextContent('hello');
  });

  it('shows a loading line, and the room id as its name, until the room is synced', () => {
    show(roomDesk());

    expect(screen.getByRole('log', { name: '!room:wired.example' })).toHaveTextContent(
      'Loading room…',
    );
    expect(screen.getByRole('heading')).toHaveTextContent('!room:wired.example');
  });

  it('marks skipped events with an ellipsis button that loads them', () => {
    show(
      roomDesk(
        roomSync({ timeline: [textEvent('$1', 'old')] }),
        roomSync({ timeline: [textEvent('$2', 'new')], limited: true }),
      ),
    );

    expect(screen.getByText('…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load the skipped messages' })).toHaveTextContent(
      '…',
    );
  });

  it('shows no gap marker when no events were skipped', () => {
    show(roomDesk(roomSync({ timeline: [textEvent('$1', 'a')] })));

    expect(screen.queryByText('…')).toBeNull();
    expect(screen.queryByText('Loading room…')).toBeNull();
  });

  it('shows what the client printed into the window after the timeline', () => {
    const desk = roomDesk(roomSync({ timeline: [textEvent('$1', 'hello')] }));

    show(appReducer(desk, printAction(ROOM_WINDOW, 'error', 'nothing was sent')));

    expect(screen.getByRole('log')).toHaveTextContent(/hello.*nothing was sent/s);
  });

  it('shows an empty log for a window that is not open', () => {
    show(roomDesk(), 'room:gone');

    expect(screen.getByRole('log', { name: 'room:gone' })).toBeEmptyDOMElement();
  });
});
