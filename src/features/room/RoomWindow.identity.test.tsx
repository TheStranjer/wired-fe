/**
 * Tests for the room header of an encrypted room (WFE-401): the lock that says
 * "encrypted" and, when the machine says a joined member's identity changed,
 * the warning "A member's identity changed". A room that is not encrypted asks
 * the machine nothing and shows neither. The identity check is a fake.
 */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { roomTopic } from './roomTopic';
import { RoomWindow } from './RoomWindow';
import { identityChanged } from '../../matrix/crypto/identityChange';
import type { AppState } from '../../state/appState';
import { roomOf } from '../../state/roomWindow';
import { AppStateProvider } from '../../state/StateContext';
import { memberEvent } from '../../test/roomMembersDesk';
import { ACCOUNT, ME, ROOM_WINDOW, roomDesk, roomSync, stateEvent } from '../../test/roomWindow';

vi.mock(import('../../matrix/crypto/identityChange'), () => ({ identityChanged: vi.fn() }));

const ENCRYPTION = stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' });
const BOB = '@bob:wired.example';

/** The room window of a desk whose sync brings {@link state}. */
function deskWith(...state: readonly Record<string, unknown>[]): AppState {
  return roomDesk(
    roomSync({ state: [memberEvent(ME, 'join'), memberEvent(BOB, 'join'), ...state] }),
  );
}

/** Renders the room window of {@link state}. */
function show(state: AppState): { readonly unmount: () => void } {
  return render(
    <AppStateProvider initial={state}>
      <RoomWindow windowId={ROOM_WINDOW} />
    </AppStateProvider>,
  );
}

describe('the header of an encrypted room', () => {
  beforeEach(() => {
    vi.mocked(identityChanged).mockReset().mockResolvedValue(false);
  });

  it('shows the lock and the word "encrypted" in the topic line', () => {
    const state = deskWith(ENCRYPTION);
    const win = state.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
    const room = win === undefined ? null : roomOf(state, win);

    expect(roomTopic(room)).toBe('🔒 encrypted');
  });

  it('warns when the machine says a joined member changed identity', async () => {
    vi.mocked(identityChanged).mockResolvedValue(true);

    show(deskWith(ENCRYPTION));

    const alert = await screen.findByRole('alert');

    expect(alert).toHaveTextContent("A member's identity changed");
    expect(identityChanged).toHaveBeenCalledWith(ACCOUNT.key, expect.arrayContaining([ME, BOB]));
  });

  it('shows no warning while every identity is as the reader approved it', async () => {
    show(deskWith(ENCRYPTION));

    await vi.waitFor(() => {
      expect(identityChanged).toHaveBeenCalledExactlyOnceWith(
        ACCOUNT.key,
        expect.arrayContaining([ME, BOB]),
      );
    });

    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks the machine nothing in a room that is not encrypted', () => {
    vi.mocked(identityChanged).mockResolvedValue(true);

    show(deskWith());

    expect(identityChanged).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('asks the machine nothing in an encrypted room with no joined member', () => {
    show(roomDesk(roomSync({ state: [ENCRYPTION] })));

    expect(identityChanged).not.toHaveBeenCalled();
  });

  it('ignores an answer that arrives after the window is gone', async () => {
    const answer = Promise.withResolvers<boolean>();
    vi.mocked(identityChanged).mockReturnValue(answer.promise);
    const view = show(deskWith(ENCRYPTION));

    view.unmount();
    answer.resolve(true);

    await expect(answer.promise).resolves.toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
