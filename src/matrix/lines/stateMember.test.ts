/** Tests for membership transitions as state lines. */
import { describe, expect, it } from 'vitest';

import { ME, roster, stateEvent } from './lineFixtures';
import { membershipChangeOf } from './stateMember';
import { toStateLine } from './toStateLine';

const EIRI = '@eiri:wired.example';
const MEMBERS = roster({ [ME]: 'Lain', [EIRI]: 'Eiri' });

/** The text of the line the member event of EIRI makes, or null when it makes none. */
function memberLine(
  content: Record<string, unknown>,
  prev?: Record<string, unknown>,
  sender = EIRI,
): string | null {
  return (
    toStateLine(stateEvent('m.room.member', content, { stateKey: EIRI, sender }), prev, MEMBERS)
      ?.text ?? null
  );
}

describe('membership lines: coming and going', () => {
  it('reads a join, with or without an earlier invite', () => {
    expect(memberLine({ membership: 'join' })).toBe('* Eiri joined');
    expect(memberLine({ membership: 'join' }, { membership: 'invite' })).toBe('* Eiri joined');
  });

  it('reads a leave', () => {
    expect(memberLine({ membership: 'leave' }, { membership: 'join' })).toBe('* Eiri left');
  });

  it('reads a rejected invite', () => {
    expect(memberLine({ membership: 'leave' }, { membership: 'invite' })).toBe(
      '* Eiri rejected the invite',
    );
  });

  it('reads an invite with who sent it', () => {
    expect(memberLine({ membership: 'invite' }, undefined, ME)).toBe('* Eiri was invited by Lain');
  });

  it('reads a withdrawn invite', () => {
    expect(memberLine({ membership: 'leave' }, { membership: 'invite' }, ME)).toBe(
      "* Eiri's invite was withdrawn by Lain",
    );
  });

  it('reads a knock', () => {
    expect(memberLine({ membership: 'knock' })).toBe('* Eiri knocked');
  });

  it('says nothing when a leaver leaves again', () => {
    expect(memberLine({ membership: 'leave' }, { membership: 'leave' })).toBeNull();
  });

  it('says nothing for a membership it does not know or lacks', () => {
    expect(memberLine({ membership: 'floating' })).toBeNull();
    expect(memberLine({})).toBeNull();
  });
});

describe('membership lines: kicks and bans', () => {
  it('reads a kick, with its reason when there is one', () => {
    const prev = { membership: 'join' };

    expect(memberLine({ membership: 'leave' }, prev, ME)).toBe('* Eiri was kicked by Lain');
    expect(memberLine({ membership: 'leave', reason: 'spam' }, prev, ME)).toBe(
      '* Eiri was kicked by Lain: spam',
    );
  });

  it('reads a ban, with its reason when there is one', () => {
    expect(memberLine({ membership: 'ban' }, { membership: 'join' }, ME)).toBe(
      '* Eiri was banned by Lain',
    );
    expect(memberLine({ membership: 'ban', reason: 'abuse' }, undefined, ME)).toBe(
      '* Eiri was banned by Lain: abuse',
    );
  });

  it('reads an unban', () => {
    expect(memberLine({ membership: 'leave' }, { membership: 'ban' }, ME)).toBe(
      '* Eiri was unbanned',
    );
  });

  it('ignores an empty reason', () => {
    expect(memberLine({ membership: 'ban', reason: '' }, undefined, ME)).toBe(
      '* Eiri was banned by Lain',
    );
  });
});

describe('membership lines: profile changes', () => {
  const join = { membership: 'join' };

  it('reads a new display name as a rename, not a second join', () => {
    expect(memberLine({ ...join, displayname: 'Eiri K' }, { ...join, displayname: 'Eiri' })).toBe(
      '* Eiri changed their display name to Eiri K',
    );
  });

  it('falls back to the user id for a name that was added', () => {
    expect(memberLine({ ...join, displayname: 'Eiri' }, join)).toBe(
      `* ${EIRI} changed their display name to Eiri`,
    );
  });

  it('reads a removed display name', () => {
    expect(memberLine(join, { ...join, displayname: 'Eiri' })).toBe(
      '* Eiri removed their display name',
    );
  });

  it('makes a rename or a removed name no change to the roster', () => {
    const rename = stateEvent('m.room.member', { ...join, displayname: 'K' }, { stateKey: EIRI });

    expect(
      toStateLine(rename, { ...join, displayname: 'Eiri' }, MEMBERS)?.membershipChange,
    ).toBeNull();
  });

  it('reads a new avatar', () => {
    expect(memberLine({ ...join, avatar_url: 'mxc://a/b' }, join)).toBe(
      '* Eiri changed their avatar',
    );
  });

  it('prefers the name when both changed', () => {
    expect(
      memberLine(
        { ...join, displayname: 'New', avatar_url: 'mxc://a/b' },
        { ...join, displayname: 'Old' },
      ),
    ).toBe('* Old changed their display name to New');
  });

  it('says nothing when the profile is the same', () => {
    expect(
      memberLine({ ...join, displayname: 'Eiri' }, { ...join, displayname: 'Eiri' }),
    ).toBeNull();
  });
});

describe('membership lines: the change they make', () => {
  /** The `membershipChange` of the member event of EIRI. */
  function changeOf(
    content: Record<string, unknown>,
    prev?: Record<string, unknown>,
    sender = ME,
  ): unknown {
    return toStateLine(
      stateEvent('m.room.member', content, { stateKey: EIRI, sender }),
      prev,
      MEMBERS,
    )?.membershipChange;
  }

  it('marks a join as joined, and a leave, kick or ban as left', () => {
    expect(changeOf({ membership: 'join' })).toBe('joined');
    expect(changeOf({ membership: 'leave' }, { membership: 'join' }, EIRI)).toBe('left');
    expect(changeOf({ membership: 'leave' }, { membership: 'join' })).toBe('left');
    expect(changeOf({ membership: 'ban' })).toBe('left');
  });

  it('marks everything else as neither', () => {
    expect(changeOf({ membership: 'invite' })).toBeNull();
    expect(changeOf({ membership: 'knock' })).toBeNull();
    expect(changeOf({ membership: 'leave' }, { membership: 'invite' })).toBeNull();
  });
});

describe(membershipChangeOf, () => {
  it('says neither for an event that changes nothing', () => {
    const context = {
      event: stateEvent('m.room.member', { membership: 'leave' }, { stateKey: EIRI }),
      prev: { membership: 'leave' },
      members: MEMBERS,
      stateKey: EIRI,
      by: 'Lain',
    };

    expect(membershipChangeOf(context)).toBeNull();
  });
});
