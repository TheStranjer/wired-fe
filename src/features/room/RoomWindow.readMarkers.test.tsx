/**
 * Tests for marking a room read (WFE-377), on fake timers with the call itself
 * a spy: the markers go out for the newest event while the window is on
 * screen, focused and scrolled to the newest line, and not when it is scrolled
 * up, hidden or unfocused; at most once every two seconds; as a private
 * receipt when `matrixPrivateReceipts` is on; and never without a session.
 */
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RoomWindow } from './RoomWindow';
import { sendReadMarkers } from '../../api/matrix/readMarkers';
import type { AppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { openRoom } from '../../state/roomWindow';
import { type RoomView, renderRoom as renderWindow } from '../../test/roomView';
import {
  ACCOUNT,
  ROOM_ID,
  ROOM_WINDOW,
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

const OTHER = '!other:wired.example';

/** Scrolls the log to {@link top} of a 500px-high content in a 100px view, as a browser would (not to 0, which asks for older history). */
function scrollTo(top: number): void {
  const log = screen.getByRole('log');
  Object.defineProperties(log, {
    scrollTop: { configurable: true, value: top, writable: true },
    clientHeight: { configurable: true, value: 100 },
    scrollHeight: { configurable: true, value: 500 },
  });
  fireEvent.scroll(log);
}

/** A desk whose room has the messages {@link ids}. */
function deskWith(...ids: readonly string[]): AppState {
  return roomDesk(roomSync({ timeline: ids.map((id) => textEvent(id, id)) }));
}

describe('marking a room read', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(sendReadMarkers).mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends the newest event as fully read and as the receipt while the window is read', () => {
    renderRoom(deskWith('$1', '$2'));

    expect(sendReadMarkers).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ baseUrl: 'https://wired.example' }),
      { roomId: ROOM_ID, eventId: '$2', privateReceipt: false },
    );
  });

  it('sends nothing for a room with no events', () => {
    renderRoom(roomDesk(roomSync({})));

    expect(sendReadMarkers).not.toHaveBeenCalled();
  });

  it('does not send while the log is scrolled up, and sends when it returns to the bottom', () => {
    const view = renderRoom(roomDesk(roomSync({})));
    scrollTo(200);

    view.deliver(roomSync({ timeline: [textEvent('$1', 'new')] }));
    vi.advanceTimersByTime(10_000);

    expect(sendReadMarkers).not.toHaveBeenCalled();

    scrollTo(400);

    expect(sendReadMarkers).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      roomId: ROOM_ID,
      eventId: '$1',
      privateReceipt: false,
    });
  });

  it('sends at most once every two seconds, the newest event last', () => {
    const view = renderRoom(deskWith('$1'));

    vi.advanceTimersByTime(500);
    view.deliver(roomSync({ timeline: [textEvent('$2', 'b')] }));
    view.deliver(roomSync({ timeline: [textEvent('$3', 'c')] }));
    vi.advanceTimersByTime(1499);

    expect(sendReadMarkers).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);

    expect(
      vi.mocked(sendReadMarkers).mock.calls.map(([, markers]) => markers.eventId),
    ).toStrictEqual(['$1', '$3']);
  });

  it('sends the receipt as a private one when matrixPrivateReceipts is on', () => {
    const quiet = appReducer(deskWith('$1'), {
      type: 'settings',
      settings: { matrixPrivateReceipts: true },
    });

    renderRoom(quiet);

    expect(sendReadMarkers).toHaveBeenCalledWith(expect.anything(), {
      roomId: ROOM_ID,
      eventId: '$1',
      privateReceipt: true,
    });
  });

  it('does not send for a window no pane shows', () => {
    renderRoom(appReducer(deskWith('$1'), openRoom(ACCOUNT.key, OTHER, 'here')));

    expect(sendReadMarkers).not.toHaveBeenCalled();
  });

  it('does not send for a window on screen that is not the focused one', () => {
    renderRoom(appReducer(deskWith('$1'), openRoom(ACCOUNT.key, OTHER, 'vsplit')));

    expect(sendReadMarkers).not.toHaveBeenCalled();
  });

  it('sends nothing when the account has no Matrix session', () => {
    const signedOut = appReducer(deskWith('$1'), {
      type: 'accounts',
      accounts: [{ ...ACCOUNT, matrix: null }],
      activeKey: ACCOUNT.key,
    });

    renderRoom(signedOut);

    expect(sendReadMarkers).not.toHaveBeenCalled();
  });
});
