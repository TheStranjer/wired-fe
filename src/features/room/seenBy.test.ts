/**
 * Tests for who has seen the reader's last message (WFE-377): the other users
 * whose receipt is on it or on a later event, by display name, and nobody
 * when the reader has said nothing, the message is only a local echo, or no
 * one has read it.
 */
import { describe, expect, it } from 'vitest';

import { roomItems } from './roomItems';
import { seenBy } from './seenBy';
import { addLocalEcho } from '../../state/matrixTimelineEcho';
import { message } from '../../state/matrixTimelineFixtures';
import {
  ME,
  memberEvent,
  receiptEvent,
  roomDesk,
  roomSync,
  syncedRoom,
  textEvent,
} from '../../test/roomWindow';

const BOB = '@bob:wired.example';
const EVE = '@eve:wired.example';

/** The "seen by" of the room that {@link parts} describe. */
function seenIn(parts: Parameters<typeof roomSync>[0]): ReturnType<typeof seenBy> {
  const room = syncedRoom(
    roomDesk(roomSync({ state: [memberEvent(BOB, 'Bob'), memberEvent(EVE, 'Eve')], ...parts })),
  );
  return seenBy(room, roomItems(room, ME), ME);
}

const TIMELINE = [textEvent('$1', 'hi'), textEvent('$2', 'yo', BOB), textEvent('$3', 'hey')];

describe(seenBy, () => {
  it('names the users whose receipt is on the last own message or later, sorted', () => {
    const seen = seenIn({
      timeline: TIMELINE,
      ephemeral: [receiptEvent('$3', [EVE]), receiptEvent('$3', [BOB])],
    });

    expect(seen).toStrictEqual({ eventId: '$3', names: ['Bob', 'Eve'] });
  });

  it('counts a receipt on a later event, and leaves out one on an earlier event', () => {
    const seen = seenIn({
      timeline: [...TIMELINE, textEvent('$4', 'later', BOB)],
      ephemeral: [receiptEvent('$4', [BOB]), receiptEvent('$2', [EVE])],
    });

    expect(seen?.names).toStrictEqual(['Bob']);
  });

  it('leaves out the reader’s own receipt and one on an event the timeline does not hold', () => {
    const seen = seenIn({
      timeline: TIMELINE,
      ephemeral: [receiptEvent('$3', [ME]), receiptEvent('$unknown', [EVE])],
    });

    expect(seen).toBeNull();
  });

  it('is none when nobody has read anything', () => {
    expect(seenIn({ timeline: TIMELINE })).toBeNull();
  });

  it('is none when the reader has said nothing', () => {
    const seen = seenIn({
      timeline: [textEvent('$2', 'yo', BOB)],
      ephemeral: [receiptEvent('$2', [BOB])],
    });

    expect(seen).toBeNull();
  });

  it('looks past a local echo to the last message the server has', () => {
    const room = syncedRoom(
      roomDesk(roomSync({ timeline: TIMELINE, ephemeral: [receiptEvent('$3', [BOB])] })),
    );
    const echoed = { ...room, timeline: addLocalEcho(room.timeline, 't1', message('$x')) };

    expect(seenBy(echoed, roomItems(echoed, ME), ME)?.eventId).toBe('$3');
  });
});
