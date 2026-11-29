/** Tests `reactInRoom`: the refusals that send nothing and the call that does. */
import { describe, expect, it } from 'vitest';

import { reactInRoom } from './roomReact';
import type { AppState } from '../../state/appState';
import { homeserver } from '../../test/roomCommand';
import { ROOM_WINDOW, roomDesk, roomSync, stateEvent, textEvent } from '../../test/roomWindow';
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

describe(reactInRoom, () => {
  it('says the room is not available before /sync has delivered it', async () => {
    const sent = homeserver();
    const state = roomDesk();

    const error = await reactInRoom(state, windowOf(state), CLICK);

    expect(error).toBe('This room is not available yet');
    expect(sent).toStrictEqual([]);
  });

  it('refuses an encrypted room', async () => {
    const sent = homeserver();
    const encrypted = stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' });
    const state = roomDesk(roomSync({ state: [encrypted], timeline: [textEvent('$1', 'hi')] }));

    const error = await reactInRoom(state, windowOf(state), CLICK);

    expect(error).toBe("Encryption isn't ready, so nothing was sent to this encrypted room");
    expect(sent).toStrictEqual([]);
  });

  it('sends the reaction and answers null when the server takes it', async () => {
    const sent = homeserver(200, { event_id: '$new' });
    const state = roomDesk(roomSync({ timeline: [textEvent('$1', 'hi')] }));

    const error = await reactInRoom(state, windowOf(state), CLICK);

    expect(error).toBeNull();
    expect(sent).toHaveLength(1);
  });
});
