/**
 * Tests for the membership actions on offer (WFE-379): an invite for somebody
 * outside the room, a kick for somebody in it, a ban for anybody not banned,
 * each only with the power for it, and nothing for the viewer themselves.
 */
import { describe, expect, it } from 'vitest';

import { memberActions } from './matrixMemberActions';
import { memberRoom } from '../test/matrixMembersRoom';
import { memberOf, stateOf } from '../test/matrixRoom';

const ME = '@me:x.example';
const BOB = '@bob:x.example';

const create = stateOf('m.room.create', { room_version: '10' });

/** A room where I hold {@link level}, with {@link bob} as the member {@link membership}. */
function roomWithBob(level: number, membership?: string) {
  return memberRoom(
    create,
    stateOf('m.room.power_levels', { users: { [ME]: level } }),
    memberOf(ME, 'join'),
    ...(membership === undefined ? [] : [memberOf(BOB, membership)]),
  );
}

describe(memberActions, () => {
  it.each([
    ['somebody the room never heard of', undefined, ['invite', 'ban']],
    ['somebody who left', 'leave', ['invite', 'ban']],
    ['somebody who knocked', 'knock', ['invite', 'kick', 'ban']],
    ['a member', 'join', ['kick', 'ban']],
    ['somebody invited', 'invite', ['kick', 'ban']],
    ['somebody banned', 'ban', []],
  ])('offers for %s: %j', (_who, membership, offered) => {
    expect(memberActions(roomWithBob(100, membership), ME, BOB)).toStrictEqual(offered);
  });

  it('offers only the invite to somebody without the power to kick or ban', () => {
    expect(memberActions(roomWithBob(0, undefined), ME, BOB)).toStrictEqual(['invite']);
    expect(memberActions(roomWithBob(0, 'join'), ME, BOB)).toStrictEqual([]);
  });

  it('offers nothing for myself', () => {
    expect(memberActions(roomWithBob(100, 'join'), ME, ME)).toStrictEqual([]);
  });
});
