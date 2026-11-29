/**
 * Tests for a room window's topic line (WFE-367): the topic as plain text, a
 * lock mark in front of it for an encrypted room, the lock alone when there
 * is no topic, and nothing for a room that has not been synced.
 */
import { describe, expect, it } from 'vitest';

import { roomTopic } from './roomTopic';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import { roomOf } from '../../state/roomWindow';
import { ROOM_WINDOW, roomDesk, roomSync, stateEvent } from '../../test/roomWindow';

/** The room of a desk whose sync brings {@link state}. */
function roomWith(...state: readonly Record<string, unknown>[]): MatrixRoom {
  const desk = roomDesk(roomSync({ state }));
  const win = desk.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
  const room = win === undefined ? null : roomOf(desk, win);
  if (room === null) {
    throw new Error('no room');
  }
  return room;
}

const TOPIC = stateEvent('$t', 'm.room.topic', { topic: 'the wired\nis here' });
const ENCRYPTION = stateEvent('$e', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' });

describe(roomTopic, () => {
  it('is the topic as one line of plain text', () => {
    expect(roomTopic(roomWith(TOPIC))).toBe('the wired is here');
  });

  it('puts a lock mark in front of the topic of an encrypted room', () => {
    expect(roomTopic(roomWith(TOPIC, ENCRYPTION))).toBe('🔒 the wired is here');
  });

  it('is the lock mark and its word for an encrypted room with no topic', () => {
    expect(roomTopic(roomWith(ENCRYPTION))).toBe('🔒 encrypted');
  });

  it('is empty for a room with no topic that is not encrypted, or not synced', () => {
    expect(roomTopic(roomWith())).toBe('');
    expect(roomTopic(null)).toBe('');
  });
});
