/**
 * Tests for the members window's grouping (WFE-379): joined members by power
 * (Admins from 100, Moderators from 50, Members), invited ones last, sorted by
 * name, empty groups left out, names disambiguated, presence attached.
 */
import { describe, expect, it } from 'vitest';

import { memberGroups } from './matrixMemberGroups';
import type { MatrixPresenceMap } from './matrixPresence';
import { memberRoom } from '../test/matrixMembersRoom';
import { CREATOR, memberOf, stateOf } from '../test/matrixRoom';

const ZED = '@zed:x.example';
const MIA = '@mia:x.example';
const AL = '@al:x.example';
const BO = '@bo:x.example';
const IVY = '@ivy:x.example';
const GONE = '@gone:x.example';

const create = stateOf('m.room.create', { room_version: '10' });
const levels = stateOf('m.room.power_levels', {
  users: { [ZED]: 100, [MIA]: 50, [BO]: 49, [IVY]: 100 },
});

/** The groups as `[name, user ids]` pairs. */
function listing(
  room: ReturnType<typeof memberRoom>,
  presence: MatrixPresenceMap = new Map(),
): readonly (readonly [string, readonly string[]])[] {
  return memberGroups(room, presence).map((group) => [
    group.name,
    group.rows.map((row) => row.userId),
  ]);
}

describe(memberGroups, () => {
  it('groups the joined by power, puts the invited last and sorts each group by name', () => {
    const room = memberRoom(
      create,
      levels,
      memberOf(BO, 'join', 'Bo'),
      memberOf(ZED, 'join', 'Zed'),
      memberOf(AL, 'join', 'Al'),
      memberOf(MIA, 'join', 'Mia'),
      memberOf(IVY, 'invite', 'Ivy'),
      memberOf(GONE, 'leave', 'Gone'),
    );

    expect(listing(room)).toStrictEqual([
      ['admins', [ZED]],
      ['moderators', [MIA]],
      ['members', [AL, BO]],
      ['invited', [IVY]],
    ]);
  });

  it('puts the creators of a version 12 room, whose power is unbounded, among the admins', () => {
    const room = memberRoom(
      stateOf('m.room.create', { room_version: '12' }),
      stateOf('m.room.power_levels', {}),
      memberOf(CREATOR, 'join', 'Creator'),
    );

    expect(listing(room)).toStrictEqual([['admins', [CREATOR]]]);
  });

  it('leaves out the groups nobody is in, and a room nobody is known in lists nothing', () => {
    expect(listing(memberRoom(create, memberOf(AL, 'join', 'Al')))).toStrictEqual([
      ['members', [AL]],
    ]);
    expect(memberGroups(memberRoom(create), new Map())).toStrictEqual([]);
  });

  it('names a row the way the spec says and carries the presence of its user', () => {
    const room = memberRoom(
      create,
      memberOf(AL, 'join', 'Sam'),
      memberOf(BO, 'join', 'Sam'),
      memberOf(IVY, 'join'),
    );

    const rows = memberGroups(room, new Map([[AL, { state: 'online' }]]))[0]?.rows;

    expect(rows?.map((row) => [row.name, row.presence])).toStrictEqual([
      [IVY, null],
      [`Sam (${AL})`, 'online'],
      [`Sam (${BO})`, null],
    ]);
  });
});
