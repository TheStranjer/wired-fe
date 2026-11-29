/**
 * Tests for the gap marker of a room window (WFE-370): clicking it fills the
 * gap with `/messages` from `gapBefore`, page after page, and stops at events
 * the timeline already holds; a failure shows one line with a retry.
 */
import { fireEvent, screen, waitForElementToBeRemoved } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RoomWindow } from './RoomWindow';
import type { AppState } from '../../state/appState';
import { type MessagesPage, pagedText, serveMessages } from '../../test/roomHistory';
import { showRoom } from '../../test/roomHistoryView';
import { ROOM_WINDOW, roomDesk, roomSync, textEvent } from '../../test/roomWindow';

const FILL = { name: 'Load the skipped messages' };

/** Shows the room window of {@link state}. */
function show(state: AppState): void {
  showRoom(state, <RoomWindow windowId={ROOM_WINDOW} />);
}

/** A room with `$1`, then a limited sync that skipped events before `$4`. */
function gappedDesk(): AppState {
  return roomDesk(
    roomSync({ timeline: [textEvent('$1', 'old')] }),
    roomSync({ timeline: [textEvent('$4', 'new')], limited: true, prevBatch: 'p2' }),
  );
}

describe('the gap marker', () => {
  it('fills the gap page after page and stops at events already held', async () => {
    const pages: readonly MessagesPage[] = [
      { chunk: [pagedText('$3', 'three'), pagedText('$2', 'two')], end: 'p3' },
      { chunk: [pagedText('$1', 'old'), pagedText('$0', 'zero')], end: 'p4' },
    ];
    const seen = serveMessages((n) => pages[n] ?? null);
    show(gappedDesk());

    fireEvent.click(screen.getByRole('button', FILL));

    await waitForElementToBeRemoved(() => screen.queryByText('Loading earlier messages…'));

    expect(screen.queryByRole('button', FILL)).toBeNull();
    expect(screen.getByRole('log')).toHaveTextContent(/old.*two.*three.*new/s);
    expect(screen.getByRole('log')).not.toHaveTextContent(/zero/);
    expect(seen.map((query) => query.get('from'))).toStrictEqual(['p2', 'p3']);
    expect(seen[0]?.get('limit')).toBe('30');
  });

  it('shows a failure with a retry at the gap, and fills it on retry', async () => {
    const pages: (MessagesPage | null)[] = [
      null,
      { chunk: [pagedText('$2', 'two'), pagedText('$1', 'old')], end: 'p3' },
    ];
    const seen = serveMessages((n) => pages[n] ?? null);
    show(gappedDesk());

    fireEvent.click(screen.getByRole('button', FILL));

    await screen.findByText('Could not load earlier messages');

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText(/two/);

    expect(screen.queryByText('Could not load earlier messages')).toBeNull();
    expect(seen).toHaveLength(2);
  });
});
