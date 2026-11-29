/**
 * Tests for the `room` window kind (WFE-367, WFE-371): it registers under its
 * kind with the topic line (topic text, lock mark when encrypted), and what is
 * posted into it is sent to the room as an `m.text` message, or as an `m.emote`
 * when the draft is an action, as the window's account.
 */
import { describe, expect, it, vi } from 'vitest';

import { windowKind } from './windowKind';
import type { AppState } from '../../state/appState';
import { answerSends, sendDesk } from '../../test/matrixSend';
import { ROOM_WINDOW, roomDesk, roomSync, stateEvent } from '../../test/roomWindow';
import type { WindowState } from '../../windows/model';

vi.mock(
  import('../../api/matrix/readMarkers'),
  async () => await import('../../test/readMarkersMock'),
);

/** The room window of {@link state}. */
function roomWindowOf(state: AppState): WindowState {
  const win = state.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
  if (win === undefined) {
    throw new Error('no room window');
  }
  return win;
}

describe('the room window kind', () => {
  it('is the room kind', () => {
    expect(windowKind.kind).toBe('room');
  });

  it('words the topic line with the topic and the lock mark of an encrypted room', () => {
    const state = roomDesk(
      roomSync({
        state: [
          stateEvent('$t', 'm.room.topic', { topic: 'serial' }),
          stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' }),
        ],
      }),
    );

    expect(windowKind.topic(roomWindowOf(state), state)).toBe('🔒 serial');
  });

  it('has an empty topic line before the room is synced', () => {
    const state = roomDesk();

    expect(windowKind.topic(roomWindowOf(state), state)).toBe('');
  });

  it('sends plain text into the room as an m.text message', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(Response.json({ event_id: '$1' }));

    const result = await windowKind.onPost?.(
      { text: '/slash' },
      roomWindowOf(desk.state()),
      desk.context(),
    );

    expect(result).toBeNull();
    expect(seen[0]?.body).toStrictEqual({ msgtype: 'm.text', body: '/slash' });
    expect(desk.timeline().events).toHaveLength(1);
  });

  it('sends an action draft as an m.emote', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(Response.json({ event_id: '$1' }));

    await windowKind.onPost?.(
      { text: 'waves', emote: true },
      roomWindowOf(desk.state()),
      desk.context(),
    );

    expect(seen[0]?.body).toStrictEqual({ msgtype: 'm.emote', body: 'waves' });
  });

  it('sends a draft with a relation as a reply', async () => {
    const desk = sendDesk(roomSync({}));
    const seen = answerSends(Response.json({ event_id: '$1' }));
    const relation = { kind: 'reply', eventId: '$a', userId: '@bob:wired.example' } as const;

    await windowKind.onPost?.({ text: 'hi', relation }, roomWindowOf(desk.state()), desk.context());

    expect(seen[0]?.body).toMatchObject({
      'm.relates_to': { 'm.in_reply_to': { event_id: '$a' } },
    });
  });

  it('answers with the refusal of an encrypted room', async () => {
    const desk = sendDesk(
      roomSync({
        state: [stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' })],
      }),
    );

    const result = await windowKind.onPost?.(
      { text: 'secret' },
      roomWindowOf(desk.state()),
      desk.context(),
    );

    expect(result).toContain("Encryption isn't ready");
  });

  it('refuses a window that names no room', async () => {
    const desk = sendDesk(roomSync({}));
    const win = roomWindowOf(desk.state());

    const result = await windowKind.onPost?.(
      { text: 'hello' },
      { ...win, ref: { ...win.ref, target: null } },
      desk.context(),
    );

    expect(result).toBe("You can't post in this window");
  });
});
