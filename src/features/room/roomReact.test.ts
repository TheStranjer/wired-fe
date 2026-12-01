/** Tests `reactInRoom`: the refusals that send nothing and the call that does. */
import { describe, expect, it, vi } from 'vitest';

import { type ReactionSite, reactInRoom } from './roomReact';
import type { AppState } from '../../state/appState';
import { homeserver } from '../../test/roomCommand';
import { ACCOUNT, ROOM_WINDOW, roomDesk, roomSync, textEvent } from '../../test/roomWindow';
import type { WindowState } from '../../windows/model';

const CLICK = { eventId: '$1', key: '👍', ownEventId: null };

/** The room window of {@link state}. */
function windowOf(state: AppState): WindowState {
  const win = state.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
  if (win === undefined) {
    throw new Error('no window');
  }
  return win;
}

/** The site of the room window of {@link state}. */
function site(state: AppState): ReactionSite {
  return { context: { state, dispatch: vi.fn() }, win: windowOf(state) };
}

describe(reactInRoom, () => {
  it('says the room is not available before /sync has delivered it', async () => {
    const sent = homeserver();
    const state = roomDesk();

    const error = await reactInRoom(site(state), CLICK);

    expect(error).toBe('This room is not available yet');
    expect(sent).toStrictEqual([]);
  });

  it('says the room is not available when the window has no account', async () => {
    const sent = homeserver();
    const state = roomDesk(roomSync({ timeline: [textEvent('$1', 'hi')] }));
    const { win } = site(state);

    const error = await reactInRoom(
      { ...site(state), win: { ...win, ref: { ...win.ref, accountKey: null } } },
      CLICK,
    );

    expect(error).toBe('This room is not available yet');
    expect(sent).toStrictEqual([]);
  });

  it('says the account is not signed in when it has no session', async () => {
    const sent = homeserver();
    const desk = roomDesk(roomSync({ timeline: [textEvent('$1', 'hi')] }));
    const state = { ...desk, accounts: [{ ...ACCOUNT, matrix: null }] };

    const error = await reactInRoom(site(state), CLICK);

    expect(error).toBe('Not logged in. Type /connect');
    expect(sent).toStrictEqual([]);
  });

  it('sends the reaction and answers null when the server takes it', async () => {
    const sent = homeserver(200, { event_id: '$new' });
    const state = roomDesk(roomSync({ timeline: [textEvent('$1', 'hi')] }));

    const error = await reactInRoom(site(state), CLICK);

    expect(error).toBeNull();
    expect(sent).toHaveLength(1);
  });
});
