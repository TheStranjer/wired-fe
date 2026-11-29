/**
 * Tests for what a room window shows of replies and redactions (WFE-385): the
 * short label of each sent message, the line of the message a reply answers
 * with its jump, and a deleted message with the reason the redaction gave.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RoomWindow } from './RoomWindow';
import type { AppState } from '../../state/appState';
import { AppStateProvider } from '../../state/StateContext';
import { ROOM_WINDOW, roomDesk, roomSync, textEvent, wireEvent } from '../../test/roomWindow';

/** The room window of {@link state}. */
function show(state: AppState): void {
  render(
    <AppStateProvider initial={state}>
      <RoomWindow windowId={ROOM_WINDOW} />
    </AppStateProvider>,
  );
}

/** A text message that answers the message {@link target}. */
function replyEvent(id: string, body: string, target: string): Record<string, unknown> {
  const content = {
    msgtype: 'm.text',
    body,
    'm.relates_to': { 'm.in_reply_to': { event_id: target } },
  };
  return wireEvent(id, 'm.room.message', content);
}

describe('the room window’s messages', () => {
  it('gives every sent message a short label in the order it came', () => {
    show(roomDesk(roomSync({ timeline: [textEvent('$1', 'first'), textEvent('$2', 'second')] })));

    expect(screen.getByText('[a0]')).toBeInTheDocument();
    expect(screen.getByText('[a1]')).toBeInTheDocument();
  });

  it('shows the line of the message a reply answers and scrolls to that message on a click', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    show(
      roomDesk(
        roomSync({ timeline: [textEvent('$1', 'hello wired'), replyEvent('$2', 'hi', '$1')] }),
      ),
    );

    fireEvent.click(
      screen.getByRole('button', { name: '↳ replying to @lain:wired.example: hello wired' }),
    );

    expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: 'center' });
  });

  it('does nothing on a click when the answered message is no longer on the page', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    show(
      roomDesk(
        roomSync({ timeline: [textEvent('$1', 'hello wired'), replyEvent('$2', 'hi', '$1')] }),
      ),
    );
    document.getElementById(`${ROOM_WINDOW}:$1`)?.remove();

    fireEvent.click(
      screen.getByRole('button', { name: '↳ replying to @lain:wired.example: hello wired' }),
    );

    expect(scroll).not.toHaveBeenCalled();
  });

  it('quotes a long message cut short on one line', () => {
    const long = `${'word '.repeat(30)}end`;
    show(roomDesk(roomSync({ timeline: [textEvent('$1', long), replyEvent('$2', 'hi', '$1')] })));

    expect(
      screen.getByRole('button', { name: /^↳ replying to @lain:wired.example: word word .*…$/u }),
    ).toBeVisible();
  });

  it('says only that a reply answers a message when it is not held, or was deleted', () => {
    const redaction = {
      ...wireEvent('$r', 'm.room.redaction', { redacts: '$1', reason: 'oops' }),
    };
    show(
      roomDesk(
        roomSync({
          timeline: [
            textEvent('$1', 'gone soon'),
            replyEvent('$2', 'hi', '$1'),
            replyEvent('$3', 'hello', '$0'),
            redaction,
          ],
        }),
      ),
    );

    expect(screen.getAllByText('↳ replying to a message')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /replying/u })).toBeNull();
  });

  it('shows a deleted message as deleted, with the reason the redaction gave', () => {
    const redaction = wireEvent('$r', 'm.room.redaction', { redacts: '$1', reason: 'spam' });
    show(roomDesk(roomSync({ timeline: [textEvent('$1', 'buy now'), redaction] })));

    expect(screen.getByText('[message deleted: spam]')).toBeInTheDocument();
    expect(screen.queryByText('buy now')).toBeNull();
  });

  it('shows a deleted message without a reason as plainly deleted', () => {
    const redaction = wireEvent('$r', 'm.room.redaction', { redacts: '$1' });
    show(roomDesk(roomSync({ timeline: [textEvent('$1', 'buy now'), redaction] })));

    expect(screen.getByText('[message deleted]')).toBeInTheDocument();
  });
});
