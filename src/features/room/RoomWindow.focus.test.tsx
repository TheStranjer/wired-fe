/**
 * Tests for the event a hash route points a room window at (WFE-375): its line
 * is marked as the current location and scrolled into view, the others are
 * not, and a window nothing pointed at marks nothing and scrolls nowhere.
 */
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RoomWindow } from './RoomWindow';
import { appReducer } from '../../state/reducer';
import { AppStateProvider } from '../../state/StateContext';
import {
  ACCOUNT,
  ROOM_ID,
  ROOM_WINDOW,
  roomDesk,
  roomSync,
  textEvent,
} from '../../test/roomWindow';

const scrollIntoView = vi.fn();

/** The room window over a room holding `first` and `second`, `focus` pointed at (null for none). */
function show(focus: string | null): void {
  const desk = roomDesk(
    roomSync({ timeline: [textEvent('$1', 'first'), textEvent('$2', 'second')] }),
  );
  const state =
    focus === null
      ? desk
      : appReducer(desk, {
          type: 'matrixFocused',
          accountKey: ACCOUNT.key,
          roomId: ROOM_ID,
          eventId: focus,
          context: null,
        });
  render(
    <AppStateProvider initial={state}>
      <RoomWindow windowId={ROOM_WINDOW} />
    </AppStateProvider>,
  );
}

describe(RoomWindow, () => {
  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    scrollIntoView.mockClear();
  });

  it('marks the line of the focused event and scrolls it to the middle', () => {
    show('$2');

    expect(screen.getByText('second').closest('[aria-current="location"]')).not.toBeNull();
    expect(screen.getByText('first').closest('[aria-current]')).toBeNull();
    expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'center' });
  });

  it('marks nothing and scrolls nowhere when no event is focused', () => {
    show(null);

    expect(screen.getByText('second').closest('[aria-current]')).toBeNull();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
