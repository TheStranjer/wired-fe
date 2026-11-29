/**
 * Tests for the `matrix` slice: a `matrixSynced` action applies joined rooms
 * (state, timeline, members, summary, unread counts) and invites into the pure
 * models, keeps what a later response leaves out, drops left rooms, and leaves
 * the state alone when the response names no room.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { invited, joined } from './matrixMembers';
import { topic } from './matrixRoomInfo';
import type { MatrixSyncedAction } from './matrixSync';
import { appReducer } from './reducer';
import { SyncResponseSchema } from '../api/schemas/matrix/sync';

const ACCOUNT = 'https://wired.example#1';
const ROOM = '!room:wired.example';

/** The fields every event of a joined room has. */
function base(id: string, type: string): Record<string, unknown> {
  return { event_id: id, type, sender: '@lain:wired.example', origin_server_ts: 1 };
}

/** A text message event. */
function message(id: string, body: string): Record<string, unknown> {
  return { ...base(id, 'm.room.message'), content: { msgtype: 'm.text', body } };
}

/** A topic state event. */
function topicEvent(id: string, text: string): Record<string, unknown> {
  return { ...base(id, 'm.room.topic'), state_key: '', content: { topic: text } };
}

/** A member event. */
function member(userId: string, membership: string, name?: string): Record<string, unknown> {
  const content = { membership, ...(name === undefined ? {} : { displayname: name }) };
  return { ...base(`$m-${userId}-${membership}`, 'm.room.member'), state_key: userId, content };
}

/** The action for a response whose `rooms` is {@link rooms}. */
function synced(
  rooms: Record<string, unknown>,
  extra: Record<string, unknown> = {},
): MatrixSyncedAction {
  const response = v.parse(SyncResponseSchema, { next_batch: 's1', rooms, ...extra });
  return { type: 'matrixSynced', accountKey: ACCOUNT, response };
}

/** The state after the actions. */
function run(...actions: readonly MatrixSyncedAction[]): ReturnType<typeof initialAppState> {
  return actions.reduce(appReducer, initialAppState());
}

/** The joined room {@link ROOM} of the account after the actions. */
function roomAfter(...actions: readonly MatrixSyncedAction[]) {
  const room = run(...actions)
    .matrix.get(ACCOUNT)
    ?.rooms.get(ROOM);
  if (room === undefined) {
    throw new Error('no room');
  }
  return room;
}

describe('matrixSynced', () => {
  it('applies a joined room: state, timeline, members, summary and unread counts', () => {
    const room = roomAfter(
      synced({
        join: {
          [ROOM]: {
            summary: {
              'm.heroes': ['@bob:x'],
              'm.joined_member_count': 2,
              'm.invited_member_count': 1,
            },
            state: { events: [topicEvent('$t', 'serial')] },
            timeline: {
              events: [member('@lain:wired.example', 'join', 'Lain'), message('$e1', 'hi')],
              limited: false,
            },
            unread_notifications: { notification_count: 3, highlight_count: 1 },
          },
        },
      }),
    );

    expect(topic(room.state)).toBe('serial');
    expect(room.state.summary).toStrictEqual({
      heroes: ['@bob:x'],
      joinedMemberCount: 2,
      invitedMemberCount: 1,
    });
    expect(room.timeline.events).toStrictEqual(['$m-@lain:wired.example-join', '$e1']);
    expect(joined(room.members)).toStrictEqual(['@lain:wired.example']);
    expect([room.notificationCount, room.highlightCount]).toStrictEqual([3, 1]);
  });

  it('keeps what a later response leaves out and adds what it brings', () => {
    const room = roomAfter(
      synced({
        join: {
          [ROOM]: {
            summary: { 'm.heroes': ['@bob:x'], 'm.joined_member_count': 2 },
            timeline: { events: [message('$e1', 'a')] },
            unread_notifications: { notification_count: 3, highlight_count: 1 },
          },
        },
      }),
      synced({
        join: {
          [ROOM]: {
            summary: { 'm.invited_member_count': 4 },
            timeline: { events: [message('$e2', 'b')] },
            unread_notifications: { notification_count: 0 },
          },
        },
      }),
    );

    expect(room.state.summary).toStrictEqual({
      heroes: ['@bob:x'],
      joinedMemberCount: 2,
      invitedMemberCount: 4,
    });
    expect(room.timeline.events).toStrictEqual(['$e1', '$e2']);
    expect([room.notificationCount, room.highlightCount]).toStrictEqual([0, 1]);
  });

  it('reads the state of a room from state_after only when the server sends it', () => {
    const room = roomAfter(
      synced({
        join: {
          [ROOM]: {
            state_after: { events: [topicEvent('$t2', 'after')] },
            timeline: { events: [topicEvent('$t1', 'timeline')] },
          },
        },
      }),
    );

    expect(topic(room.state)).toBe('after');
  });

  it('applies an invite', () => {
    const state = run(
      synced({
        invite: {
          [ROOM]: {
            invite_state: {
              events: [
                {
                  type: 'm.room.name',
                  state_key: '',
                  sender: '@bob:x',
                  content: { name: 'Wired' },
                },
                {
                  type: 'm.room.member',
                  state_key: '@lain:wired.example',
                  sender: '@bob:x',
                  content: { membership: 'invite' },
                },
              ],
            },
          },
        },
      }),
    );

    const invite = state.matrix.get(ACCOUNT)?.invites.get(ROOM);

    expect(invite?.state.roomId).toBe(ROOM);
    expect(invite?.state.stateEvents.get('m.room.name')?.get('')?.content).toStrictEqual({
      name: 'Wired',
    });
    expect(state.matrix.get(ACCOUNT)?.rooms.size).toBe(0);
  });

  it('drops the invite when the room is joined, and the room when it is left', () => {
    const invite = { invite: { [ROOM]: { invite_state: { events: [] } } } };
    const joinedRoom = { join: { [ROOM]: { timeline: { events: [] } } } };

    const afterJoin = run(synced(invite), synced(joinedRoom)).matrix.get(ACCOUNT);
    const afterLeave = run(
      synced(invite),
      synced(joinedRoom),
      synced({ leave: { [ROOM]: {} } }),
    ).matrix.get(ACCOUNT);

    expect([afterJoin?.invites.size, afterJoin?.rooms.size]).toStrictEqual([0, 1]);
    expect([afterLeave?.invites.size, afterLeave?.rooms.size]).toStrictEqual([0, 0]);
  });

  it('drops an invite that was declined', () => {
    const invite = { invite: { [ROOM]: { invite_state: { events: [] } } } };

    const state = run(synced(invite), synced({ leave: { [ROOM]: {} } }));

    expect(state.matrix.get(ACCOUNT)?.invites.size).toBe(0);
  });

  it('keeps the invited members of a joined room apart from the joined ones', () => {
    const room = roomAfter(
      synced({
        join: {
          [ROOM]: {
            state: { events: [member('@a:x', 'join'), member('@b:x', 'invite')] },
          },
        },
      }),
    );

    expect([joined(room.members), invited(room.members)]).toStrictEqual([['@a:x'], ['@b:x']]);
  });

  it('keeps the accounts apart', () => {
    const first = synced({ join: { [ROOM]: {} } });
    const other: MatrixSyncedAction = { ...first, accountKey: 'https://other.example#2' };

    const state = run(first, other);

    expect([...state.matrix.keys()]).toStrictEqual([ACCOUNT, 'https://other.example#2']);
  });

  it('makes the account an entry on a first response that names no room', () => {
    const state = run(synced({}));

    expect(state.matrix.get(ACCOUNT)?.rooms.size).toBe(0);
  });

  it('is the same state when a later response names no room', () => {
    const state = run(synced({ join: { [ROOM]: {} } }));

    expect(appReducer(state, synced({}, { account_data: { events: [] } }))).toBe(state);
  });
});
