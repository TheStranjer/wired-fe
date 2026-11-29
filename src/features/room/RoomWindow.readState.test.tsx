/**
 * Tests for the read state a room window shows (WFE-377): a "new since you
 * were here" divider under the line the `m.fully_read` marker was on when the
 * window showed the room (and not under the newest line, an unknown event or
 * a missing marker; nor moving as the marker does), and "seen by N" under the
 * reader's own last message with the names as its description.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RoomWindow } from './RoomWindow';
import type { AppState } from '../../state/appState';
import { type RoomView, renderRoom as renderWindow } from '../../test/roomView';
import {
  ME,
  ROOM_WINDOW,
  fullyReadEvent,
  memberEvent,
  receiptEvent,
  roomDesk,
  roomSync,
  textEvent,
} from '../../test/roomWindow';

vi.mock(
  import('../../api/matrix/readMarkers'),
  async () => await import('../../test/readMarkersMock'),
);

/** Renders the room window over {@link state}. */
function renderRoom(state: AppState): RoomView {
  return renderWindow(state, <RoomWindow windowId={ROOM_WINDOW} />);
}

const BOB = '@bob:wired.example';
const EVE = '@eve:wired.example';
const DIVIDER = 'New since you were here';

/** A room with the messages one, two and three, the marker on {@link marker}. */
function desk(marker: string | null) {
  return roomDesk(
    roomSync({
      timeline: [textEvent('$1', 'one'), textEvent('$2', 'two'), textEvent('$3', 'three')],
      accountData: marker === null ? [] : [fullyReadEvent(marker)],
    }),
  );
}

describe('the new-since-you-were-here divider', () => {
  it('sits under the line the fully-read marker is on', () => {
    renderRoom(desk('$2'));

    expect(screen.getByRole('log')).toHaveTextContent(/one.*two.*New since you were here.*three/s);
    expect(screen.getAllByText(DIVIDER)).toHaveLength(1);
  });

  it.each([
    ['is on the newest line', '$3'],
    ['is not in the timeline', '$gone'],
    ['is not set', null],
  ])('is not drawn when the marker %s', (_case, marker) => {
    renderRoom(desk(marker));

    expect(screen.queryByText(DIVIDER)).toBeNull();
  });

  it('stays where it was when the marker moves while the window is open', () => {
    const view = renderRoom(desk('$1'));

    view.deliver(roomSync({ accountData: [fullyReadEvent('$3')] }));

    expect(screen.getByRole('log')).toHaveTextContent(/one.*New since you were here.*two.*three/s);
  });

  it('is placed from the marker the room had when it first showed, after loading', () => {
    const view = renderRoom(roomDesk());

    expect(screen.queryByText(DIVIDER)).toBeNull();

    view.deliver(
      roomSync({
        timeline: [textEvent('$1', 'one'), textEvent('$2', 'two')],
        accountData: [fullyReadEvent('$1')],
      }),
    );

    expect(screen.getByRole('log')).toHaveTextContent(/one.*New since you were here.*two/s);
  });
});

describe('seen by', () => {
  const MINE = [textEvent('$1', 'hello'), textEvent('$2', 'reply', BOB), textEvent('$3', 'mine')];

  it('counts the users who have read the reader’s last message and names them as its description', () => {
    renderRoom(
      roomDesk(
        roomSync({
          state: [memberEvent(BOB, 'Bob'), memberEvent(EVE, 'Eve')],
          timeline: MINE,
          ephemeral: [receiptEvent('$3', [BOB, EVE]), receiptEvent('$1', [ME])],
        }),
      ),
    );

    const mark = screen.getByRole('button', { name: 'seen by 2' });

    expect(mark).toHaveAccessibleDescription('Bob, Eve');
  });

  it('follows a new receipt', () => {
    const view = renderRoom(roomDesk(roomSync({ timeline: MINE })));

    expect(screen.queryByRole('button', { name: /seen by/ })).toBeNull();

    view.deliver(roomSync({ ephemeral: [receiptEvent('$3', [BOB])] }));

    expect(screen.getByRole('button', { name: 'seen by 1' })).toBeInTheDocument();
  });

  it('is shown under the reader’s own last message only', () => {
    renderRoom(roomDesk(roomSync({ timeline: MINE, ephemeral: [receiptEvent('$3', [BOB])] })));

    expect(screen.getByRole('log')).toHaveTextContent(/mine.*seen by 1/s);
    expect(screen.getAllByRole('button', { name: /seen by/ })).toHaveLength(1);
  });
});
