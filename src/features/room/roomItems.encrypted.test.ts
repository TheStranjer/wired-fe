/**
 * Tests for the "not encrypted" mark of a room's lines (WFE-401): a message in
 * the clear in an encrypted room (sent before encryption was turned on, or by
 * a client that skipped it) is marked; a decrypted one, one that cannot be
 * decrypted, an unsent echo, a deleted message, and any message of a room that
 * is not encrypted are not.
 */
import { describe, expect, it } from 'vitest';

import { roomItems } from './roomItems';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import type { TimelineEntry } from '../../state/matrixTimelineTypes';
import { roomOf } from '../../state/roomWindow';
import {
  ME,
  ROOM_WINDOW,
  roomDesk,
  roomSync,
  stateEvent,
  textEvent,
  wireEvent,
} from '../../test/roomWindow';

const ENCRYPTION = stateEvent('$enc', 'm.room.encryption', { algorithm: 'm.megolm.v1.aes-sha2' });

/** The room that a sync of {@link state} and {@link timeline} delivers. */
function roomOfSync(
  state: readonly Record<string, unknown>[],
  timeline: readonly Record<string, unknown>[],
): MatrixRoom {
  const desk = roomDesk(roomSync({ state, timeline }));
  const win = desk.windows.windows.find((candidate) => candidate.id === ROOM_WINDOW);
  const room = win === undefined ? null : roomOf(desk, win);
  if (room === null) {
    throw new Error('no room');
  }
  return room;
}

/** {@link room} with the entry of {@link id} changed by what {@link patch} says of it. */
function patched(
  room: MatrixRoom,
  id: string,
  patch: Partial<TimelineEntry> | ((entry: TimelineEntry) => Partial<TimelineEntry>),
): MatrixRoom {
  const entry = room.timeline.byId.get(id);
  if (entry === undefined) {
    throw new Error('no entry');
  }
  const changes = typeof patch === 'function' ? patch(entry) : patch;
  const byId = new Map(room.timeline.byId).set(id, { ...entry, ...changes });
  return { ...room, timeline: { ...room.timeline, byId } };
}

/** The first line's `unencrypted` mark of {@link room}. */
function markOf(room: MatrixRoom): unknown {
  const [item] = roomItems(room, ME);
  return item !== undefined && 'unencrypted' in item ? item.unencrypted : undefined;
}

describe('the "not encrypted" mark in roomItems', () => {
  it('marks a message in the clear in an encrypted room', () => {
    expect(markOf(roomOfSync([ENCRYPTION], [textEvent('$1', 'hi')]))).toBe(true);
  });

  it('does not mark a message in a room that is not encrypted', () => {
    expect(markOf(roomOfSync([], [textEvent('$1', 'hi')]))).toBeUndefined();
  });

  it('does not mark a message that was decrypted', () => {
    const room = roomOfSync([ENCRYPTION], [textEvent('$1', 'hi')]);
    const trust = { shield: 'none', reason: null } as const;

    expect(
      markOf(patched(room, '$1', (entry) => ({ event: { ...entry.event, trust } }))),
    ).toBeUndefined();
  });

  it('does not mark an encrypted message that cannot be decrypted', () => {
    const room = roomOfSync([ENCRYPTION], [wireEvent('$1', 'm.room.encrypted', {})]);

    expect(markOf(room)).toBeUndefined();
  });

  it.each([
    ['an unsent echo', { state: 'pending' }],
    ['an echo that failed', { state: 'failed' }],
    ['a deleted message', { redacted: true }],
  ] as const)('does not mark %s', (_name, patch) => {
    const room = roomOfSync([ENCRYPTION], [textEvent('$1', 'hi')]);

    expect(markOf(patched(room, '$1', patch))).toBeUndefined();
  });
});
