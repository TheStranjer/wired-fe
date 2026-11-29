/**
 * Tests for the unread state of room windows (WFE-377): a `/sync` that carries
 * a room's `unread_notifications` sets its window's unread count and highlight
 * from `notification_count` and `highlight_count`, a window on screen holds
 * none, and a response without the counts leaves the window alone. The status
 * line's side is in src/app/statusEntries.matrix.test.ts.
 */
import { describe, expect, it } from 'vitest';

import type { AppState } from './appState';
import { appReducer } from './reducer';
import { openRoom } from './roomWindow';
import {
  ACCOUNT,
  ROOM_WINDOW,
  roomDesk,
  roomSync,
  roomSynced,
  textEvent,
} from '../test/roomWindow';

/** The room window of {@link state}, as its windows list holds it. */
function roomWindow(state: AppState): { unread: number; highlight: boolean } | undefined {
  return state.windows.windows.find((win) => win.id === ROOM_WINDOW);
}

/** A desk whose room window is open but hidden: another room took its pane. */
function hiddenDesk(): AppState {
  const desk = roomDesk(roomSync({ timeline: [textEvent('$1', 'hello')] }));
  return appReducer(desk, openRoom(ACCOUNT.key, '!other:wired.example', 'here'));
}

describe('the unread counts of a room window', () => {
  it('take the server’s notification and highlight counts while the window is hidden', () => {
    const state = appReducer(
      hiddenDesk(),
      roomSynced(roomSync({ counts: { notification: 3, highlight: 1 } })),
    );

    expect(roomWindow(state)).toMatchObject({ unread: 3, highlight: true });
  });

  it('are replaced, not added to, by the next counts, and cleared by zero', () => {
    const counted = appReducer(
      hiddenDesk(),
      roomSynced(roomSync({ counts: { notification: 3, highlight: 1 } })),
    );
    const fewer = appReducer(
      counted,
      roomSynced(roomSync({ counts: { notification: 1, highlight: 0 } })),
    );
    const none = appReducer(
      fewer,
      roomSynced(roomSync({ counts: { notification: 0, highlight: 0 } })),
    );

    expect(roomWindow(fewer)).toMatchObject({ unread: 1, highlight: false });
    expect(roomWindow(none)).toMatchObject({ unread: 0, highlight: false });
  });

  it('stay as they were when the response carries no counts', () => {
    const counted = appReducer(
      hiddenDesk(),
      roomSynced(roomSync({ counts: { notification: 2, highlight: 0 } })),
    );

    const state = appReducer(
      counted,
      roomSynced(roomSync({ timeline: [textEvent('$2', 'more')] })),
    );

    expect(roomWindow(state)).toMatchObject({ unread: 2 });
  });

  it('are none for a window on screen', () => {
    const desk = roomDesk(roomSync({}));

    const state = appReducer(
      desk,
      roomSynced(roomSync({ counts: { notification: 4, highlight: 1 } })),
    );

    expect(roomWindow(state)).toMatchObject({ unread: 0, highlight: false });
  });

  it('are left alone for a room no window shows', () => {
    const state = appReducer(roomDesk(), openRoom(ACCOUNT.key, '!other:wired.example', 'here'));
    const closed = {
      ...state,
      windows: {
        ...state.windows,
        windows: state.windows.windows.filter((win) => win.id !== ROOM_WINDOW),
      },
    };

    const next = appReducer(
      closed,
      roomSynced(roomSync({ counts: { notification: 4, highlight: 1 } })),
    );

    expect(next.windows).toBe(closed.windows);
  });
});
