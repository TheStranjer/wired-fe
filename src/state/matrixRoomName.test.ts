import { describe, expect, it } from 'vitest';

import { withSummary } from './matrixRoom';
import { roomName } from './matrixRoomName';
import { installFakeLocale } from '../test/i18n';
import { memberOf, roomWith, stateOf } from '../test/matrixRoom';

const ME = '@me:example.org';
const ALICE = '@alice:example.org';
const BOB = '@bob:example.org';
const CAROL = '@carol:example.org';

const members = [
  memberOf(ME, 'join', 'Me'),
  memberOf(ALICE, 'join', 'Alice'),
  memberOf(BOB, 'join', 'Bob'),
  memberOf(CAROL, 'join', 'Carol'),
];

describe('roomName: name and alias', () => {
  it('uses m.room.name first', () => {
    const room = roomWith(
      stateOf('m.room.name', { name: 'Lobby' }),
      stateOf('m.room.canonical_alias', { alias: '#lobby:example.org' }),
    );

    expect(roomName(room, ME)).toBe('Lobby');
  });

  it('uses the canonical alias when the name is empty or missing', () => {
    const alias = stateOf('m.room.canonical_alias', { alias: '#lobby:example.org' });

    expect(roomName(roomWith(stateOf('m.room.name', { name: '' }), alias), ME)).toBe(
      '#lobby:example.org',
    );
    expect(roomName(roomWith(alias), ME)).toBe('#lobby:example.org');
  });

  it('ignores an alias that is empty or not text', () => {
    const room = roomWith(stateOf('m.room.canonical_alias', { alias: 5 }));

    expect(roomName(room, ME)).toBe('Empty room');
  });
});

describe('roomName: heroes', () => {
  const sized = (heroes: string[], joined: number, invited = 0): ReturnType<typeof roomWith> =>
    withSummary(roomWith(...members), {
      heroes,
      joinedMemberCount: joined,
      invitedMemberCount: invited,
    });

  it('names a room of two by the other member', () => {
    expect(roomName(sized([ALICE], 2), ME)).toBe('Alice');
  });

  it('joins two heroes with "and"', () => {
    expect(roomName(sized([ALICE, BOB], 3), ME)).toBe('Alice and Bob');
  });

  it('lists three heroes with commas and a last "and"', () => {
    expect(roomName(sized([ALICE, BOB, CAROL], 3, 1), ME)).toBe('Alice, Bob and Carol');
  });

  it('counts the others when there are fewer heroes than other members', () => {
    expect(roomName(sized([ALICE, BOB], 6), ME)).toBe('Alice, Bob and 3 others');
    expect(roomName(sized([ALICE], 3, 0), ME)).toBe('Alice and 1 other');
  });

  it('leaves the user out of the heroes', () => {
    expect(roomName(sized([ME, ALICE], 2), ME)).toBe('Alice');
  });

  it('falls back to the user id of a hero with no member event or display name', () => {
    const room = withSummary(roomWith(memberOf(ALICE, 'join')), {
      heroes: [ALICE, '@ghost:example.org'],
      joinedMemberCount: 3,
    });

    expect(roomName(room, ME)).toBe('@alice:example.org and @ghost:example.org');
  });

  it('counts a hero whose member event names no membership toward a shared name', () => {
    const room = withSummary(
      roomWith(
        stateOf('m.room.member', { displayname: 'Sam' }, ALICE),
        memberOf(BOB, 'join', 'Sam'),
      ),
      { heroes: [ALICE], joinedMemberCount: 2 },
    );

    expect(roomName(room, ME)).toBe('Sam (@alice:example.org)');
  });

  it('adds the user id to heroes who share a display name', () => {
    const room = withSummary(
      roomWith(memberOf(ALICE, 'join', 'Sam'), memberOf(BOB, 'invite', 'Sam')),
      { heroes: [ALICE, BOB], joinedMemberCount: 2, invitedMemberCount: 1 },
    );

    expect(roomName(room, ME)).toBe('Sam (@alice:example.org) and Sam (@bob:example.org)');
  });

  it('adds the user id to a hero who shares a name with a member who is not a hero', () => {
    const room = withSummary(
      roomWith(memberOf(ALICE, 'join', 'Sam'), memberOf(BOB, 'join', 'Sam'), memberOf(ME, 'join')),
      { heroes: [ALICE], joinedMemberCount: 3 },
    );

    expect(roomName(room, ME)).toBe('Sam (@alice:example.org) and 1 other');
  });

  it('does not count a member who left toward a shared name', () => {
    const room = withSummary(
      roomWith(memberOf(ALICE, 'join', 'Sam'), memberOf(BOB, 'leave', 'Sam')),
      { heroes: [ALICE], joinedMemberCount: 2 },
    );

    expect(roomName(room, ME)).toBe('Sam');
  });

  it('counts the members from their events when the summary sent no counts', () => {
    const room = withSummary(
      roomWith(memberOf(ME, 'join'), memberOf(ALICE, 'join', 'Alice'), memberOf(BOB, 'invite')),
      { heroes: [ALICE, BOB] },
    );

    expect(roomName(room, ME)).toBe('Alice and @bob:example.org');
  });

  it('words the name in the language in use', () => {
    installFakeLocale({
      state: {
        room_name_two: 'XX {first} + {second}',
        room_name_many: 'XX {names} + {last}',
        room_name_others: 'XX {names} + {count}',
      },
    });

    expect(roomName(sized([ALICE, BOB], 3), ME)).toBe('XX Alice + Bob');
    expect(roomName(sized([ALICE, BOB, CAROL], 4), ME)).toBe('XX Alice, Bob + Carol');
    expect(roomName(sized([ALICE], 4), ME)).toBe('XX Alice + 2');
  });
});

describe('roomName: empty room', () => {
  it('is "Empty room" with no heroes and no members', () => {
    expect(roomName(roomWith(), ME)).toBe('Empty room');
  });

  it('is "Empty room" with others in it but no heroes sent', () => {
    expect(roomName(withSummary(roomWith(), { joinedMemberCount: 4 }), ME)).toBe('Empty room');
  });

  it('says who was in a room the user is alone in', () => {
    const room = withSummary(roomWith(...members), {
      heroes: [ALICE],
      joinedMemberCount: 1,
      invitedMemberCount: 0,
    });

    expect(roomName(room, ME)).toBe('Empty room (was Alice)');
  });

  it('says who were in it when more than one left', () => {
    const room = withSummary(roomWith(...members), {
      heroes: [ALICE, BOB],
      joinedMemberCount: 0,
      invitedMemberCount: 0,
    });

    expect(roomName(room, ME)).toBe('Empty room (was Alice and Bob)');
  });
});
