/**
 * Tests for posting into a replaced room (WFE-412): nothing is sent, and the
 * one line returned points at the replacement; a room that was not replaced
 * still sends.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { postToRoom } from './roomPost';
import type { AppState } from '../../state/appState';
import { answerSends, sendDesk, sent } from '../../test/matrixSend';
import { ROOM_WINDOW, roomSync, stateEvent } from '../../test/roomWindow';

/** Posts `hello` into the desk's room window. */
async function post(
  desk: ReturnType<typeof sendDesk>,
  state: AppState = desk.state(),
): Promise<string | null> {
  const win = state.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
  if (win === undefined) {
    throw new Error('no room window');
  }
  return await postToRoom({ text: 'hello' }, win, { ...desk.context(), state });
}

describe('posting into a replaced room', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends nothing and points at the replacement', async () => {
    const tombstone = stateEvent('$t', 'm.room.tombstone', {
      body: 'Moved',
      replacement_room: '!new:wired.example',
    });
    const desk = sendDesk(roomSync({ state: [tombstone] }));
    const calls = answerSends();

    const result = await post(desk);

    expect(result).toBe(
      'This room was replaced, so nothing was sent. Join !new:wired.example instead.',
    );
    expect(calls).toHaveLength(0);
  });

  it('says the room has not loaded when /sync has not delivered it', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerSends();

    const result = await post(desk, { ...desk.state(), matrix: new Map() });

    expect(result).toBe('This room has not loaded yet, so nothing was sent');
    expect(calls).toHaveLength(0);
  });

  it('still sends into a room that was not replaced', async () => {
    const desk = sendDesk(roomSync({}));
    const calls = answerSends(sent());

    const result = await post(desk);

    expect(result).toBeNull();
    expect(calls).toHaveLength(1);
  });
});
