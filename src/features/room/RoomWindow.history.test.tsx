/**
 * Tests for the room window's scrollback (WFE-370): scrolling to the top (and
 * `/more`) loads 30 older events from the back token with the sync filter,
 * the members of a page reach the lines, one request runs at a time, a
 * failure shows one line with a retry, and a server with nothing older ends
 * it with "Beginning of the room". The gap marker is RoomWindow.gap.test.
 */
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RoomWindow } from './RoomWindow';
import type { AppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { type MessagesPage, pagedMember, pagedText, serveMessages } from '../../test/roomHistory';
import { NEWER, gate, scrollTop, showRoom } from '../../test/roomHistoryView';
import { ACCOUNT, ROOM_WINDOW, roomDesk } from '../../test/roomWindow';

/** Shows the room window of {@link state}. */
function show(state: AppState): void {
  showRoom(state, <RoomWindow windowId={ROOM_WINDOW} />);
}

describe('scrolling to the top of a room window', () => {
  it('loads 30 older events from the back token with the lazy-members filter, above the lines', async () => {
    const seen = serveMessages(() => ({ chunk: [pagedText('$1', 'first')], end: 'p0' }));
    show(roomDesk(NEWER));

    scrollTop();

    await screen.findByText(/first/);

    expect(screen.getByRole('log')).toHaveTextContent(/first.*second.*third/s);
    expect(Object.fromEntries(seen[0] ?? [])).toStrictEqual({
      dir: 'b',
      from: 'p1',
      limit: '30',
      filter: '{"lazy_load_members":true}',
    });
  });

  it('shows a loading line while the page is out, and drops it when the page lands', async () => {
    const held = gate();
    serveMessages(held.wait);
    show(roomDesk(NEWER));

    scrollTop();

    await screen.findByText('Loading earlier messages…');

    held.release({ chunk: [pagedText('$1', 'first')], end: 'p0' });

    await screen.findByText(/first/);

    expect(screen.queryByText('Loading earlier messages…')).toBeNull();
  });

  it('asks once while a request is out', async () => {
    const held = gate();
    const seen = serveMessages(held.wait);
    show(roomDesk(NEWER));

    scrollTop();
    scrollTop();
    fireEvent.click(screen.getByRole('button', { name: 'more' }));
    await screen.findByText('Loading earlier messages…');
    scrollTop();
    held.release({ chunk: [pagedText('$1', 'first')], end: 'p0' });
    await screen.findByText(/first/);

    expect(seen).toHaveLength(1);
  });

  it('does nothing in a room that has not been synced', () => {
    serveMessages(() => null);
    show(roomDesk());

    scrollTop();

    expect(screen.queryByText('Loading earlier messages…')).toBeNull();
  });

  it('does nothing for an account without a Matrix identity', () => {
    serveMessages(() => null);
    const plain = appReducer(roomDesk(NEWER), {
      type: 'accounts',
      accounts: [{ ...ACCOUNT, matrix: null }],
      activeKey: ACCOUNT.key,
    });
    show(plain);

    scrollTop();

    expect(screen.queryByText('Loading earlier messages…')).toBeNull();
  });
});

describe('the older command and key on a room window', () => {
  it('loads older events the way scrolling to the top does', async () => {
    const seen = serveMessages(() => ({ chunk: [pagedText('$1', 'first')], end: 'p0' }));
    show(roomDesk(NEWER));

    fireEvent.click(screen.getByRole('button', { name: 'more' }));

    await screen.findByText(/first/);

    expect(seen[0]?.get('from')).toBe('p1');
  });
});

describe('the members a page names', () => {
  it('give the older lines their display names', async () => {
    const wren = '@wren:wired.example';
    serveMessages(() => ({
      chunk: [pagedText('$1', 'hello', wren)],
      state: [pagedMember(wren, 'Wren')],
      end: 'p0',
    }));
    show(roomDesk(NEWER));

    scrollTop();

    await screen.findByText(/hello/);

    expect(screen.getByRole('log')).toHaveTextContent(/Wren/);
  });
});

describe('a failed load of older events', () => {
  it('shows one line with a retry, does not retry by scrolling, and retries on the button', async () => {
    const pages: (MessagesPage | null)[] = [null, { chunk: [pagedText('$1', 'first')], end: 'p0' }];
    const seen = serveMessages((n) => pages[n] ?? null);
    show(roomDesk(NEWER));

    scrollTop();

    await screen.findByText('Could not load earlier messages');

    scrollTop();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText(/first/);

    expect(screen.queryByText('Could not load earlier messages')).toBeNull();
    expect(seen).toHaveLength(2);
  });
});

describe('the beginning of the room', () => {
  it('is said when the server returns no end, and nothing more is asked', async () => {
    const seen = serveMessages(() => ({ chunk: [pagedText('$1', 'first')] }));
    show(roomDesk(NEWER));

    scrollTop();

    await screen.findByText('Beginning of the room');

    scrollTop();
    fireEvent.click(screen.getByRole('button', { name: 'more' }));

    expect(seen).toHaveLength(1);
  });

  it('is not said while older events can still be paged', () => {
    show(roomDesk(NEWER));

    expect(screen.queryByText('Beginning of the room')).toBeNull();
  });
});
