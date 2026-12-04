/**
 * Tests the Matrix member roster: applying `m.room.member` events, membership
 * transitions, the listing helpers and `markComplete`.
 */
import { describe, expect, it } from 'vitest';

import {
  applyMemberEvents,
  count,
  emptyMembers,
  invited,
  joined,
  markComplete,
  type MemberEvent,
} from './matrixMembers';

function member(
  userId: string,
  membership: unknown,
  extra: Record<string, unknown> = {},
): MemberEvent {
  return { type: 'm.room.member', state_key: userId, content: { membership, ...extra } };
}

describe(applyMemberEvents, () => {
  it('records membership, name and avatar', () => {
    const members = applyMemberEvents(emptyMembers(), [
      member('@a:x', 'join', { displayname: 'Alice', avatar_url: 'mxc://x/a' }),
    ]);

    expect(members.byUserId.get('@a:x')).toStrictEqual({
      membership: 'join',
      displayName: 'Alice',
      avatarUrl: 'mxc://x/a',
    });
    expect(members.complete).toBe(false);
  });

  it('leaves out an absent, empty or non-string name and avatar', () => {
    const members = applyMemberEvents(emptyMembers(), [
      member('@a:x', 'join'),
      member('@b:x', 'join', { displayname: '', avatar_url: '' }),
      member('@c:x', 'join', { displayname: 5, avatar_url: null }),
    ]);

    expect([...members.byUserId.values()]).toStrictEqual([
      { membership: 'join' },
      { membership: 'join' },
      { membership: 'join' },
    ]);
  });

  it('follows an invite into a join', () => {
    const invitedMembers = applyMemberEvents(emptyMembers(), [member('@a:x', 'invite')]);
    const joinedMembers = applyMemberEvents(invitedMembers, [member('@a:x', 'join')]);

    expect(invited(invitedMembers)).toStrictEqual(['@a:x']);
    expect(joined(joinedMembers)).toStrictEqual(['@a:x']);
    expect(invited(joinedMembers)).toStrictEqual([]);
  });

  it('follows a join into a leave and then a ban', () => {
    const joinedMembers = applyMemberEvents(emptyMembers(), [member('@a:x', 'join')]);
    const left = applyMemberEvents(joinedMembers, [member('@a:x', 'leave')]);
    const banned = applyMemberEvents(left, [member('@a:x', 'ban')]);

    expect(joined(left)).toStrictEqual([]);
    expect(count(left, 'leave')).toBe(1);
    expect(count(banned, 'ban')).toBe(1);
    expect(count(banned, 'leave')).toBe(0);
  });

  it('applies events in order and does not mutate the input', () => {
    const before = applyMemberEvents(emptyMembers(), [member('@a:x', 'join')]);
    const after = applyMemberEvents(before, [member('@a:x', 'leave'), member('@a:x', 'join')]);

    expect(count(before, 'join')).toBe(1);
    expect(count(after, 'join')).toBe(1);
    expect(after).not.toBe(before);
  });

  it('ignores other events, bad memberships and missing state keys', () => {
    const members = applyMemberEvents(emptyMembers(), [
      { type: 'm.room.name', state_key: '', content: { name: 'x' } },
      member('@a:x', 'dancing'),
      member('@a:x', undefined),
      { type: 'm.room.member', content: { membership: 'join' } },
      { type: 'm.room.member', state_key: '', content: { membership: 'join' } },
    ]);

    expect(members.byUserId.size).toBe(0);
  });

  it.each(['leave', 'ban'])('keeps the name and avatar through a bare %s', (membership) => {
    const members = applyMemberEvents(emptyMembers(), [
      member('@a:x', 'join', { displayname: 'Alice', avatar_url: 'mxc://x/a' }),
      member('@a:x', membership, { reason: 'bye', displayname: '' }),
    ]);

    expect(members.byUserId.get('@a:x')).toStrictEqual({
      membership,
      displayName: 'Alice',
      avatarUrl: 'mxc://x/a',
    });
  });

  it('takes the name and avatar a departure carries', () => {
    const members = applyMemberEvents(emptyMembers(), [
      member('@a:x', 'join', { displayname: 'Alice', avatar_url: 'mxc://x/a' }),
      member('@a:x', 'leave', { displayname: 'Alicia', avatar_url: 'mxc://x/b' }),
    ]);

    expect(members.byUserId.get('@a:x')).toStrictEqual({
      membership: 'leave',
      displayName: 'Alicia',
      avatarUrl: 'mxc://x/b',
    });
  });

  it.each(['join', 'invite'])('takes only its own content on a %s', (membership) => {
    const members = applyMemberEvents(emptyMembers(), [
      member('@a:x', 'join', { displayname: 'Alice', avatar_url: 'mxc://x/a' }),
      member('@a:x', 'leave'),
      member('@a:x', membership),
    ]);

    expect(members.byUserId.get('@a:x')).toStrictEqual({ membership });
  });
});

describe(markComplete, () => {
  it('folds in the full list and flags the roster complete', () => {
    const lazy = applyMemberEvents(emptyMembers(), [member('@a:x', 'join')]);
    const full = markComplete(lazy, [member('@a:x', 'join'), member('@b:x', 'invite')]);

    expect(full.complete).toBe(true);
    expect(joined(full)).toStrictEqual(['@a:x']);
    expect(invited(full)).toStrictEqual(['@b:x']);
    expect(lazy.complete).toBe(false);
  });

  it('keeps the roster complete when more events arrive', () => {
    const full = markComplete(emptyMembers(), []);

    expect(applyMemberEvents(full, [member('@a:x', 'join')]).complete).toBe(true);
  });
});
