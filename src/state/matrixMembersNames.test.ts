/**
 * Tests Matrix display-name calculation: no name, a unique name, collisions,
 * names shaped like a user id, and bidi control characters.
 */
import { describe, expect, it } from 'vitest';

import { applyMemberEvents, emptyMembers, type MatrixMembers } from './matrixMembers';
import { displayNameFor } from './matrixMembersNames';

function room(...entries: readonly [string, string, string?][]): MatrixMembers {
  return applyMemberEvents(
    emptyMembers(),
    entries.map(([userId, membership, displayname]) => ({
      type: 'm.room.member',
      state_key: userId,
      content: { membership, ...(displayname === undefined ? {} : { displayname }) },
    })),
  );
}

describe(displayNameFor, () => {
  it('shows the user id when there is no name', () => {
    expect(displayNameFor(room(['@a:x', 'join']), '@a:x')).toBe('@a:x');
  });

  it('shows the user id for an unknown user', () => {
    expect(displayNameFor(emptyMembers(), '@a:x')).toBe('@a:x');
  });

  it('shows a unique name as it is', () => {
    const members = room(['@a:x', 'join', 'Alice'], ['@b:x', 'join', 'Bob']);

    expect(displayNameFor(members, '@a:x')).toBe('Alice');
  });

  it('adds the user id when a joined member shares the name', () => {
    const members = room(['@a:x', 'join', 'Alice'], ['@b:y', 'join', 'Alice']);

    expect(displayNameFor(members, '@a:x')).toBe('Alice (@a:x)');
    expect(displayNameFor(members, '@b:y')).toBe('Alice (@b:y)');
  });

  it('adds the user id when an invited member shares the name', () => {
    const members = room(['@a:x', 'join', 'Alice'], ['@b:y', 'invite', 'Alice']);

    expect(displayNameFor(members, '@a:x')).toBe('Alice (@a:x)');
  });

  it('ignores members who left or were banned', () => {
    const members = room(
      ['@a:x', 'join', 'Alice'],
      ['@b:y', 'leave', 'Alice'],
      ['@c:y', 'ban', 'Alice'],
    );

    expect(displayNameFor(members, '@a:x')).toBe('Alice');
  });

  it.each(['leave', 'ban'])('keeps the name of a member after a nameless %s', (membership) => {
    const members = room(['@sam:x', 'join', 'Sam'], ['@sam:x', membership]);

    expect(displayNameFor(members, '@sam:x')).toBe('Sam');
    expect(members.byUserId.get('@sam:x')?.membership).toBe(membership);
  });

  it('shows the name a leave carries', () => {
    const members = room(['@sam:x', 'join', 'Sam'], ['@sam:x', 'leave', 'Samuel']);

    expect(displayNameFor(members, '@sam:x')).toBe('Samuel');
  });

  it('shows the user id after a rejoin without a name', () => {
    const members = room(['@sam:x', 'join', 'Sam'], ['@sam:x', 'leave'], ['@sam:x', 'join']);

    expect(displayNameFor(members, '@sam:x')).toBe('@sam:x');
  });

  it('does not disambiguate a joined member against a departed one', () => {
    const members = room(['@sam:x', 'join', 'Sam'], ['@sam:x', 'leave'], ['@b:y', 'join', 'Sam']);

    expect(displayNameFor(members, '@b:y')).toBe('Sam');
  });

  it('adds the user id to a name shaped like a user id', () => {
    const members = room(['@a:x', 'join', '@bob:example.org']);

    expect(displayNameFor(members, '@a:x')).toBe('@bob:example.org (@a:x)');
  });

  it('does not mistake a plain name with an at sign for a user id', () => {
    expect(displayNameFor(room(['@a:x', 'join', 'me @ home']), '@a:x')).toBe('me @ home');
  });

  it('strips bidi controls before comparing and showing', () => {
    const members = room(['@a:x', 'join', '‮Alice‬'], ['@b:y', 'join', 'Alice‏']);

    expect(displayNameFor(members, '@a:x')).toBe('Alice (@a:x)');
    expect(displayNameFor(members, '@b:y')).toBe('Alice (@b:y)');
  });

  it('shows the user id when only bidi controls remain', () => {
    const members = room(['@a:x', 'join', '‎⁧']);

    expect(displayNameFor(members, '@a:x')).toBe('@a:x');
  });
});
