/**
 * Tests for what the rooms window lists (WFE-368): the three groups (invites,
 * direct messages from `m.direct`, other rooms), each joined row's name,
 * unread count, highlight mark and activity, the sort by newest event then
 * name, and the inviter of an invite.
 */
import { describe, expect, it } from 'vitest';

import { roomGroups } from './roomList';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { type RoomsSync, syncedRooms } from '../../test/matrixRooms';

const ACCOUNT = 'https://wired.example#1';
const ME = '@lain:wired.example';

/** The groups of the account after one sync of {@link sync}. */
function groupsOf(sync: RoomsSync) {
  const state = appReducer(initialAppState(), syncedRooms(ACCOUNT, sync));
  return roomGroups(state.matrix.get(ACCOUNT), ME);
}

describe(roomGroups, () => {
  it('has no rows for an account sync has not told about', () => {
    expect(roomGroups(undefined, ME)).toStrictEqual({ invites: [], direct: [], rooms: [] });
  });

  it('groups invites, the rooms m.direct lists, and every other room', () => {
    const groups = groupsOf({
      join: { '!a:x': { name: 'general' }, '!b:x': { name: 'bob' }, '!c:x': { name: 'lounge' } },
      invite: { '!i:x': { name: 'secret', inviter: '@eve:x' } },
      direct: ['!b:x'],
    });

    expect(groups.invites.map((row) => row.roomId)).toStrictEqual(['!i:x']);
    expect(groups.direct.map((row) => row.roomId)).toStrictEqual(['!b:x']);
    expect(groups.rooms.map((row) => row.roomId)).toStrictEqual(['!a:x', '!c:x']);
  });

  it('names an invite and says who invited the user', () => {
    const { invites } = groupsOf({ invite: { '!i:x': { name: 'secret', inviter: '@eve:x' } } });

    expect(invites).toStrictEqual([
      { roomId: '!i:x', name: 'secret', inviter: '@eve:x', isDirect: false },
    ]);
  });

  it.each([
    [true, true],
    [false, false],
  ])('reads is_direct %s of the user member event as isDirect %s', (said, expected) => {
    const { invites } = groupsOf({ invite: { '!i:x': { inviter: '@eve:x', isDirect: said } } });

    expect(invites.map((row) => row.isDirect)).toStrictEqual([expected]);
  });

  it('leaves the inviter empty when the invite does not say', () => {
    const { invites } = groupsOf({ invite: { '!i:x': { name: 'secret' } } });

    expect(invites.map((row) => row.inviter)).toStrictEqual(['']);
  });

  it('names an invite without a name after its inviter display name', () => {
    const { invites } = groupsOf({
      invite: { '!i:x': { inviter: '@alice:x', inviterName: 'Alice' } },
    });

    expect(invites.map((row) => row.name)).toStrictEqual(['Alice']);
  });

  it('names an invite without a name or a display name after the inviter localpart', () => {
    const { invites } = groupsOf({ invite: { '!i:x': { inviter: '@alice:x' } } });

    expect(invites.map((row) => row.name)).toStrictEqual(['alice']);
  });

  it('keeps "Empty room" for an invite that says neither name nor inviter', () => {
    const { invites } = groupsOf({ invite: { '!i:x': {} } });

    expect(invites.map((row) => row.name)).toStrictEqual(['Empty room']);
  });

  it('sorts invites by name', () => {
    const { invites } = groupsOf({
      invite: { '!1:x': { name: 'zeta' }, '!2:x': { name: 'alpha' } },
    });

    expect(invites.map((row) => row.name)).toStrictEqual(['alpha', 'zeta']);
  });

  it('shows the unread count and a highlight mark when something mentions the user', () => {
    const { rooms } = groupsOf({
      join: {
        '!a:x': { name: 'quiet' },
        '!b:x': { name: 'busy', unread: 4 },
        '!c:x': { name: 'mentioned', unread: 2, highlight: 1 },
      },
    });

    const marks = Object.fromEntries(rooms.map((row) => [row.name, [row.unread, row.highlight]]));

    expect(marks).toStrictEqual({
      quiet: [0, false],
      busy: [4, false],
      mentioned: [2, true],
    });
  });

  it('sorts by the newest event first, then by name', () => {
    const { rooms } = groupsOf({
      join: {
        '!a:x': { name: 'old', at: 10 },
        '!b:x': { name: 'new', at: 30 },
        '!c:x': { name: 'beta', at: 20 },
        '!d:x': { name: 'alpha', at: 20 },
        '!e:x': { name: 'silent' },
      },
    });

    expect(rooms.map((row) => row.name)).toStrictEqual(['new', 'alpha', 'beta', 'old', 'silent']);
  });

  it('counts a synced event that is newer than the echo below it', () => {
    const join = { '!a:x': { name: 'echoed', at: 30 }, '!b:x': { name: 'other', at: 20 } };
    const synced = appReducer(initialAppState(), syncedRooms(ACCOUNT, { join }));
    const event = { type: 'm.room.message', sender: ME, origin_server_ts: 10, content: {} };
    const state = appReducer(synced, {
      type: 'matrixEcho',
      accountKey: ACCOUNT,
      roomId: '!a:x',
      change: { kind: 'add', txnId: 't', event },
    });

    const { rooms } = roomGroups(state.matrix.get(ACCOUNT), ME);

    expect(rooms.map((row) => [row.name, row.activity])).toStrictEqual([
      ['echoed', 30],
      ['other', 20],
    ]);
  });

  it('sorts the direct messages the same way', () => {
    const { direct } = groupsOf({
      join: { '!a:x': { name: 'amy', at: 1 }, '!b:x': { name: 'ben', at: 2 } },
      direct: ['!a:x', '!b:x'],
    });

    expect(direct.map((row) => row.name)).toStrictEqual(['ben', 'amy']);
  });

  it('hides a room that was replaced by a room the account has joined', () => {
    const { rooms } = groupsOf({
      join: { '!old:x': { name: 'QA two', replacedBy: '!new:x' }, '!new:x': { name: 'QA two' } },
    });

    expect(rooms.map((row) => row.roomId)).toStrictEqual(['!new:x']);
  });

  it('hides a replaced direct message the same way', () => {
    const { direct } = groupsOf({
      join: { '!old:x': { name: 'amy', replacedBy: '!new:x' }, '!new:x': { name: 'amy' } },
      direct: ['!old:x', '!new:x'],
    });

    expect(direct.map((row) => row.roomId)).toStrictEqual(['!new:x']);
  });

  it('marks a replaced room whose replacement the account has not joined', () => {
    const { rooms } = groupsOf({
      join: { '!old:x': { name: 'QA two', replacedBy: '!new:x' }, '!b:x': { name: 'other' } },
    });

    expect(Object.fromEntries(rooms.map((row) => [row.roomId, row.replaced]))).toStrictEqual({
      '!old:x': true,
      '!b:x': false,
    });
  });
});
