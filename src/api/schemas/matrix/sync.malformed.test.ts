/**
 * Tests that one malformed room never rejects a `/sync` response
 * (fixtures/matrix/sync_malformed_room.json): the bad room is left out, the
 * good ones stay, and each dropped room comes with a client message.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { type DroppedRoom, type RoomSection, SyncResponseSchema } from './sync';
import malformed from '../../fixtures/matrix/sync_malformed_room.json';

describe('the sync response schema with malformed rooms among good ones', () => {
  const sync = v.parse(SyncResponseSchema, malformed);

  it('keeps the good rooms of every section', () => {
    expect(Object.keys(sync.rooms.join)).toStrictEqual([
      '!good1:example.org',
      '!good2:example.org',
    ]);
    expect(Object.keys(sync.rooms.invite)).toStrictEqual(['!goodinvite:example.org']);
    expect(sync.rooms.join['!good1:example.org']?.timeline.events[0]?.event_id).toBe(
      '$one:example.org',
    );
    expect(sync.next_batch).toBe('s7_7_7');
  });

  it('drops the bad rooms of every section', () => {
    expect(sync.rooms.join['!bad:example.org']).toBeUndefined();
    expect(sync.rooms.join['!notanobject:example.org']).toBeUndefined();
    expect(sync.rooms.invite['!badinvite:example.org']).toBeUndefined();
    expect(sync.rooms.leave).toStrictEqual({});
    expect(sync.rooms.knock).toStrictEqual({});
  });

  it('reports each dropped room as a client message naming the room and the cause', () => {
    const dropped: readonly DroppedRoom[] = sync.dropped_rooms;
    const sections: RoomSection[] = dropped.map((room) => room.section);

    expect(dropped.map((room) => room.roomId)).toStrictEqual([
      '!bad:example.org',
      '!notanobject:example.org',
      '!badinvite:example.org',
      '!badleave:example.org',
      '!badknock:example.org',
    ]);
    expect(sections).toStrictEqual(['join', 'join', 'invite', 'leave', 'knock']);
    expect(dropped[0]?.message).toBe(
      'Matrix sync: skipped join room !bad:example.org: timeline.events.0: event_id: Invalid key: Expected "event_id" but received undefined',
    );
    expect(dropped[1]?.message).toContain('!notanobject:example.org: Invalid type');
    expect(dropped[3]?.message).toContain('timeline.events: Invalid key');
  });
});
