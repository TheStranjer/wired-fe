/**
 * Tests for the rooms that hold undecryptable events (WFE-398): a room is held
 * while an event waits, only for its own account, and not once the event opens.
 */
import { describe, expect, it } from 'vitest';

import { encrypted } from './decryptFakes';
import { heldRooms, track } from './undecryptable';

describe(heldRooms, () => {
  it('lists the rooms of the account with events that wait for a key', () => {
    const waiting = { ...encrypted('$a'), utd: 'waiting_key' } as const;
    track({ accountKey: 'held-1', roomId: '!a:x' }, encrypted('$a'), waiting);
    track({ accountKey: 'held-1', roomId: '!b:x' }, encrypted('$b'), waiting);
    track({ accountKey: 'held-2', roomId: '!c:x' }, encrypted('$c'), waiting);

    expect(heldRooms('held-1')).toStrictEqual(['!a:x', '!b:x']);
  });

  it('drops a room whose events opened', () => {
    const scope = { accountKey: 'held-3', roomId: '!a:x' };
    track(scope, encrypted('$a'), { ...encrypted('$a'), utd: 'waiting_key' });
    track(scope, encrypted('$a'), { ...encrypted('$a'), type: 'm.room.message' });

    expect(heldRooms('held-3')).toStrictEqual([]);
  });
});
