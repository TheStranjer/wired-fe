/** Tests for creation, encryption, tombstone, join rules, history and power levels as state lines. */
import { describe, expect, it } from 'vitest';

import { ME, roster, stateEvent } from './lineFixtures';
import type { MatrixStateLine } from './stateTypes';
import { toStateLine } from './toStateLine';

const EIRI = '@eiri:wired.example';
const MEMBERS = roster({ [ME]: 'Lain', [EIRI]: 'Eiri' });

/** The line `type` with `content` makes. */
function lineOf(
  type: string,
  content: Record<string, unknown>,
  prev?: Record<string, unknown>,
): MatrixStateLine | null {
  return toStateLine(stateEvent(type, content), prev, MEMBERS);
}

/** Its text, or null when there is no line. */
function textOf(
  type: string,
  content: Record<string, unknown>,
  prev?: Record<string, unknown>,
): string | null {
  return lineOf(type, content, prev)?.text ?? null;
}

describe('state lines: one-off events', () => {
  it('reads the creation of the room', () => {
    expect(textOf('m.room.create', { room_version: '11' })).toBe('* Lain created the room');
  });

  it('reads encryption being enabled, once', () => {
    const content = { algorithm: 'm.megolm.v1.aes-sha2' };

    expect(textOf('m.room.encryption', content)).toBe(
      '* Messages in this room are now end-to-end encrypted',
    );
    expect(textOf('m.room.encryption', content, content)).toBeNull();
  });

  it('reads a tombstone with the room to join as the click target', () => {
    const line = lineOf('m.room.tombstone', { replacement_room: '!new:wired.example' });

    expect(line?.text).toBe('* This room was replaced. Join the new room: !new:wired.example');
    expect(line?.replacementRoomId).toBe('!new:wired.example');
  });

  it('reads a tombstone that names no room', () => {
    const line = lineOf('m.room.tombstone', {});

    expect(line?.text).toBe('* This room was replaced');
    expect(line?.replacementRoomId).toBeNull();
  });

  it('gives no click target to other lines', () => {
    expect(lineOf('m.room.create', {})?.replacementRoomId).toBeNull();
  });
});

describe('state lines: join rules and history', () => {
  it.each([
    ['public', '* Lain made the room public'],
    ['invite', '* Lain made the room invite-only'],
    ['knock', '* Lain made the room knock-only'],
    ['restricted', '* Lain made the room restricted to members of other spaces'],
    ['knock_restricted', '* Lain made the room knock-only for members of other spaces'],
    ['odd', '* Lain made the room odd'],
  ])('reads the join rule %s', (rule, text) => {
    expect(textOf('m.room.join_rules', { join_rule: rule }, { join_rule: 'zzz' })).toBe(text);
  });

  it('says nothing when the join rule is the same or missing', () => {
    expect(
      textOf('m.room.join_rules', { join_rule: 'public' }, { join_rule: 'public' }),
    ).toBeNull();
    expect(textOf('m.room.join_rules', {})).toBeNull();
  });

  it.each([
    ['shared', '* Lain made future history visible to all room members'],
    ['invited', '* Lain made future history visible to room members, from when they were invited'],
    ['joined', '* Lain made future history visible to room members, from when they joined'],
    ['world_readable', '* Lain made future history visible to anyone'],
    ['odd', '* Lain made future history visible to odd'],
  ])('reads the history visibility %s', (visibility, text) => {
    expect(textOf('m.room.history_visibility', { history_visibility: visibility })).toBe(text);
  });

  it('says nothing when the history visibility is the same or missing', () => {
    const same = { history_visibility: 'shared' };

    expect(textOf('m.room.history_visibility', same, same)).toBeNull();
    expect(textOf('m.room.history_visibility', {})).toBeNull();
  });
});

describe('state lines: power levels', () => {
  it('lists the users promoted or demoted', () => {
    expect(
      textOf(
        'm.room.power_levels',
        { users: { [ME]: 100, [EIRI]: 50 } },
        { users: { [ME]: 100, [EIRI]: 0 } },
      ),
    ).toBe('* Lain changed power levels: Eiri from 0 to 50');
    expect(
      textOf('m.room.power_levels', { users: { [ME]: 100 } }, { users: { [ME]: 100, [EIRI]: 50 } }),
    ).toBe('* Lain changed power levels: Eiri from 50 to 0');
  });

  it('lists more than one user, and counts users_default', () => {
    expect(
      textOf('m.room.power_levels', { users: {}, users_default: 10 }, { users: { [ME]: 100 } }),
    ).toBe('* Lain changed power levels: Lain from 100 to 10');
    expect(
      textOf(
        'm.room.power_levels',
        { users: { [ME]: 100, [EIRI]: 50 } },
        { users: { [ME]: 99, [EIRI]: 49 } },
      ),
    ).toBe('* Lain changed power levels: Lain from 99 to 100, Eiri from 49 to 50');
  });

  it('only says who changed them when no user did', () => {
    expect(textOf('m.room.power_levels', { ban: 50 }, { ban: 60 })).toBe(
      '* Lain changed power levels',
    );
  });

  it('copes with a users map that is malformed', () => {
    expect(textOf('m.room.power_levels', { users: ['x'] }, { users: 'x' })).toBe(
      '* Lain changed power levels',
    );
    expect(textOf('m.room.power_levels', { users: { [EIRI]: '50' } }, {})).toBe(
      '* Lain changed power levels',
    );
  });
});

describe(toStateLine, () => {
  it('gives no line for an event that is not state', () => {
    const plain = {
      event_id: '$p',
      type: 'm.room.name',
      sender: ME,
      origin_server_ts: 1,
      content: {},
    };

    expect(toStateLine(plain, undefined, MEMBERS)).toBeNull();
  });

  it('gives no line for a state type it does not describe', () => {
    expect(textOf('m.room.pinned_events', { pinned: ['$a'] })).toBeNull();
    expect(textOf('org.example.custom', {})).toBeNull();
  });

  it('carries the event id, time and sender with the name from the roster', () => {
    expect(lineOf('m.room.create', {})).toStrictEqual({
      kind: 'state',
      eventId: '$state',
      sender: { userId: ME, name: 'Lain' },
      ts: 42,
      text: '* Lain created the room',
      membershipChange: null,
      replacementRoomId: null,
    });
  });

  it('shows the user id for a sender the roster does not know', () => {
    expect(
      toStateLine(stateEvent('m.room.create', {}, { sender: '@x:y' }), undefined, MEMBERS)?.text,
    ).toBe('* @x:y created the room');
  });
});
