/**
 * Tests for the typing line of the room window (WFE-376): a polite live region
 * under the log, naming who types by display name without the reader, and
 * replaced by each sync's `m.typing`.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RoomWindow } from './RoomWindow';
import type { AppState } from '../../state/appState';
import { AppStateProvider } from '../../state/StateContext';
import {
  ME,
  ROOM_WINDOW,
  memberEvent,
  roomDesk,
  roomSync,
  typingEvent,
} from '../../test/roomWindow';

const MEMBERS = [
  memberEvent('@alice:wired.example', 'alice'),
  memberEvent('@bob:wired.example', 'bob'),
  memberEvent('@carol:wired.example', 'carol'),
];

/** The room window of {@link state}. */
function show(state: AppState): void {
  render(
    <AppStateProvider initial={state}>
      <RoomWindow windowId={ROOM_WINDOW} />
    </AppStateProvider>,
  );
}

/** The typing line: the polite live region under the log. */
function line(): HTMLElement {
  const region = screen.getByRole('status');

  expect(region).toHaveAttribute('aria-live', 'polite');

  return region;
}

describe('the typing line', () => {
  it('is an empty polite live region while nobody types', () => {
    show(roomDesk(roomSync({ state: MEMBERS })));

    expect(line()).toBeEmptyDOMElement();
  });

  it('is there, and empty, for a room that is not synced', () => {
    show(roomDesk());

    expect(line()).toBeEmptyDOMElement();
  });

  it('names one typer by display name', () => {
    show(roomDesk(roomSync({ state: MEMBERS, ephemeral: [typingEvent('@alice:wired.example')] })));

    expect(line()).toHaveTextContent('alice is typing…');
  });

  it('names two typers', () => {
    show(
      roomDesk(
        roomSync({
          state: MEMBERS,
          ephemeral: [typingEvent('@alice:wired.example', '@bob:wired.example')],
        }),
      ),
    );

    expect(line()).toHaveTextContent('alice and bob are typing…');
  });

  it('says several people for three or more', () => {
    show(
      roomDesk(
        roomSync({
          state: MEMBERS,
          ephemeral: [
            typingEvent('@alice:wired.example', '@bob:wired.example', '@carol:wired.example'),
          ],
        }),
      ),
    );

    expect(line()).toHaveTextContent('several people are typing…');
  });

  it('leaves the reader out', () => {
    show(roomDesk(roomSync({ state: MEMBERS, ephemeral: [typingEvent(ME)] })));

    expect(line()).toBeEmptyDOMElement();
  });

  it('shows only the latest sync typers', () => {
    show(
      roomDesk(
        roomSync({ state: MEMBERS, ephemeral: [typingEvent('@alice:wired.example')] }),
        roomSync({ ephemeral: [typingEvent('@bob:wired.example')] }),
      ),
    );

    expect(line()).toHaveTextContent('bob is typing…');
    expect(screen.queryByText(/alice/u)).toBeNull();
  });
});
