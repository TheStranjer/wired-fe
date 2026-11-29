/**
 * Tests the `/sync` response schema against the spec example, an empty sync
 * and a sync with every section (fixtures/matrix/sync*.json): what is parsed,
 * what defaults to empty, and that the raw event objects survive.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { type SyncResponse, SyncResponseSchema } from './sync';
import type { InvitedRoom, JoinedRoom, KnockedRoom, LeftRoom } from './syncRoom';
import spec from '../../fixtures/matrix/sync.json';
import empty from '../../fixtures/matrix/sync_empty.json';
import full from '../../fixtures/matrix/sync_full.json';

/** The room {@link id} of a parsed section, which a test has just shown is there. */
function roomOf<TRoom>(rooms: Readonly<Record<string, TRoom>>, id: string): TRoom {
  const room = rooms[id];
  if (room === undefined) {
    throw new Error(`no room ${id}`);
  }
  return room;
}

describe('the sync response schema on the spec example', () => {
  const sync: SyncResponse = v.parse(SyncResponseSchema, spec);
  const joined: JoinedRoom = roomOf(sync.rooms.join, '!726s6s6q:example.com');

  it('reads the batch token and the global sections', () => {
    expect(sync.next_batch).toBe('s72595_4483_1934');
    expect(sync.presence.events[0]).toMatchObject({
      type: 'm.presence',
      sender: '@example:localhost',
      content: { presence: 'online' },
    });
    expect(sync.account_data.events.map((event) => event.type)).toStrictEqual([
      'org.example.custom.config',
    ]);
    expect(sync.dropped_rooms).toStrictEqual([]);
  });

  it('reads the joined room: summary, timeline, state, ephemeral and account data', () => {
    expect(joined.summary).toStrictEqual({
      'm.heroes': ['@alice:example.com', '@bob:example.com'],
      'm.joined_member_count': 2,
      'm.invited_member_count': 0,
    });
    expect(joined.timeline).toMatchObject({ limited: true, prev_batch: 't34-23535_0_0' });
    expect(joined.timeline.events.map((event) => event.type)).toStrictEqual([
      'm.room.member',
      'm.room.message',
    ]);
    expect(joined.state.events[0]?.unsigned?.membership).toBe('join');
  });

  it('reads the sticky, ephemeral and account data events of the joined room', () => {
    expect(joined.sticky.events[0]?.sticky).toStrictEqual({ duration_ms: 600_000 });
    expect(joined.ephemeral.events.map((event) => event.type)).toStrictEqual([
      'm.typing',
      'm.receipt',
    ]);
    expect(joined.account_data.events.map((event) => event.type)).toStrictEqual([
      'm.tag',
      'org.example.custom.room.config',
    ]);
  });

  it('reads the unread counts, per room and per thread', () => {
    expect(joined.unread_notifications).toStrictEqual({
      highlight_count: 1,
      notification_count: 5,
    });
    expect(joined.unread_thread_notifications).toStrictEqual({
      $threadroot: { highlight_count: 3, notification_count: 6 },
    });
  });

  it('reads the invite and the knock', () => {
    const invited: InvitedRoom = roomOf(sync.rooms.invite, '!696r7674:example.com');
    const knocked: KnockedRoom = roomOf(sync.rooms.knock, '!223asd456:example.com');

    expect(invited.invite_state.events.map((event) => event.type)).toStrictEqual([
      'm.room.name',
      'm.room.member',
    ]);
    expect(knocked.knock_state.events[1]?.content).toStrictEqual({ membership: 'knock' });
    expect(sync.rooms.leave).toStrictEqual({});
  });
});

describe('the sync response schema on an empty sync', () => {
  it('defaults every section to empty', () => {
    expect(v.parse(SyncResponseSchema, empty)).toStrictEqual({
      next_batch: 's1_1_1',
      rooms: { join: {}, invite: {}, leave: {}, knock: {} },
      presence: { events: [] },
      account_data: { events: [] },
      to_device: { events: [] },
      device_lists: { changed: [], left: [] },
      device_one_time_keys_count: {},
      device_unused_fallback_key_types: [],
      dropped_rooms: [],
    });
  });

  it('defaults a bare room, and a bare `rooms`, to empty', () => {
    const sync = v.parse(SyncResponseSchema, {
      next_batch: 'x',
      rooms: { join: { '!bare:example.org': {} } },
    });

    expect(roomOf(sync.rooms.join, '!bare:example.org')).toStrictEqual({
      summary: { 'm.heroes': [] },
      state: { events: [] },
      timeline: { events: [], limited: false },
      account_data: { events: [] },
      sticky: { events: [] },
      ephemeral: { events: [] },
      unread_thread_notifications: {},
    });
  });

  it('defaults what a section leaves out', () => {
    const sync = v.parse(SyncResponseSchema, {
      next_batch: 'x',
      rooms: {},
      presence: {},
      device_lists: {},
    });
    const summarised = v.parse(SyncResponseSchema, {
      next_batch: 'x',
      rooms: { join: { '!s:example.org': { summary: {} } } },
    });

    expect(sync.rooms).toStrictEqual({ join: {}, invite: {}, leave: {}, knock: {} });
    expect(sync.presence).toStrictEqual({ events: [] });
    expect(sync.device_lists).toStrictEqual({ changed: [], left: [] });
    expect(roomOf(summarised.rooms.join, '!s:example.org').summary).toStrictEqual({
      'm.heroes': [],
    });
  });

  it('refuses a response with no batch token', () => {
    expect(v.safeParse(SyncResponseSchema, {}).success).toBe(false);
  });
});

describe('the sync response schema on a sync with every section', () => {
  const sync = v.parse(SyncResponseSchema, full);

  it('reads the encryption sections', () => {
    expect(sync.device_lists).toStrictEqual({
      changed: ['@alice:example.org'],
      left: ['@carol:example.org'],
    });
    expect(sync.device_one_time_keys_count).toStrictEqual({ signed_curve25519: 50 });
    expect(sync.device_unused_fallback_key_types).toStrictEqual(['signed_curve25519']);
  });

  it('keeps the original object of a to-device event', () => {
    const [encrypted, request] = sync.to_device.events;

    expect(encrypted?.type).toBe('m.room.encrypted');
    expect(encrypted?.sender).toBe('@alice:example.org');
    expect(encrypted?.raw).toStrictEqual(full.to_device.events[0]);
    expect(encrypted?.raw['org.example.unknown']).toBe('kept in raw only');
    expect(request?.raw).toStrictEqual(full.to_device.events[1]);
  });

  it('reads the joined room, with `state_after` and the raw encrypted event', () => {
    const joined = roomOf(sync.rooms.join, '!full:example.org');
    const encrypted = joined.timeline.events[0];

    expect(joined.state_after?.events[0]?.type).toBe('m.room.topic');
    expect(encrypted?.unsigned).toStrictEqual({ age: 10, transaction_id: 'wired-0002' });
    expect(encrypted?.raw).toStrictEqual(full.rooms.join['!full:example.org'].timeline.events[0]);
  });

  it('reads the unread counts and the heroes of the joined room', () => {
    const joined = roomOf(sync.rooms.join, '!full:example.org');

    expect(joined.unread_notifications).toStrictEqual({
      highlight_count: 0,
      notification_count: 2,
    });
    expect(joined.summary['m.heroes']).toStrictEqual(['@alice:example.org']);
  });

  it('reads the invite and the knock', () => {
    expect(roomOf(sync.rooms.invite, '!invited:example.org').invite_state.events).toHaveLength(1);
    expect(
      roomOf(sync.rooms.knock, '!knocked:example.org').knock_state.events[0]?.raw,
    ).toStrictEqual(full.rooms.knock['!knocked:example.org'].knock_state.events[0]);
  });

  it('reads the left room', () => {
    const left: LeftRoom = roomOf(sync.rooms.leave, '!left:example.org');

    expect(left.state_after).toBeUndefined();
    expect(left.state.events[0]?.type).toBe('m.room.name');
    expect(left.timeline).toMatchObject({ limited: true, prev_batch: 't5-6_7_8' });
    expect(left.account_data.events[0]?.type).toBe('org.example.left');
    expect(sync.dropped_rooms).toStrictEqual([]);
  });
});
