/** Tests for power levels as state lines. */
import { describe, expect, it } from 'vitest';

import { ME, roster, stateEvent } from './lineFixtures';
import { toStateLine } from './toStateLine';

const EIRI = '@eiri:wired.example';
const MEMBERS = roster({ [ME]: 'Lain', [EIRI]: 'Eiri' });

/** The text of the line a power-levels event with `content` makes, or null when it makes none. */
function textOf(content: Record<string, unknown>, prev?: Record<string, unknown>): string | null {
  return toStateLine(stateEvent('m.room.power_levels', content), prev, MEMBERS)?.text ?? null;
}

describe('state lines: power levels', () => {
  it('lists the users promoted or demoted', () => {
    expect(textOf({ users: { [ME]: 100, [EIRI]: 50 } }, { users: { [ME]: 100, [EIRI]: 0 } })).toBe(
      '* Lain changed power levels: Eiri from 0 to 50',
    );
    expect(textOf({ users: { [ME]: 100 } }, { users: { [ME]: 100, [EIRI]: 50 } })).toBe(
      '* Lain changed power levels: Eiri from 50 to 0',
    );
  });

  it('lists more than one user, and counts users_default', () => {
    expect(textOf({ users: {}, users_default: 10 }, { users: { [ME]: 100 } })).toBe(
      '* Lain changed power levels: Lain from 100 to 10',
    );
    expect(textOf({ users: { [ME]: 100, [EIRI]: 50 } }, { users: { [ME]: 99, [EIRI]: 49 } })).toBe(
      '* Lain changed power levels: Lain from 99 to 100, Eiri from 49 to 50',
    );
  });

  it('lists a change of the defaults and of the action levels, and leaves a user out who is the same', () => {
    expect(
      textOf(
        { users: { [ME]: 100 }, events_default: 100, invite: 100, kick: 50 },
        { users: { [ME]: 100 }, events_default: 0, invite: 0, kick: 50 },
      ),
    ).toBe(
      '* Lain changed power levels: default level to send events from 0 to 100, level to invite from 0 to 100',
    );
  });

  it('reads an unset level as its spec default', () => {
    expect(textOf({ ban: 70, redact: 50 }, { redact: 60 })).toBe(
      '* Lain changed power levels: level to ban from 50 to 70, level to remove messages from 60 to 50',
    );
    expect(textOf({ state_default: 100 }, { ban: 50 })).toBe(
      '* Lain changed power levels: default level to change settings from 50 to 100',
    );
  });

  it('lists a change of the level an event type needs', () => {
    expect(
      textOf(
        { events: { 'm.room.name': 100, 'm.room.topic': 50 } },
        { events: { 'm.room.name': 50, 'm.room.avatar': 50, 'm.room.topic': 50 } },
      ),
    ).toBe(
      '* Lain changed power levels: m.room.name from 50 to 100, m.room.avatar from 50 to default',
    );
    expect(textOf({ events: { 'm.room.name': 50 } }, { ban: 50 })).toBe(
      '* Lain changed power levels: m.room.name from default to 50',
    );
  });

  it('says only who changed them when nothing visible did', () => {
    expect(textOf({ ban: 50 }, { ban: 50, kick: 50 })).toBe('* Lain changed power levels');
  });

  it('reads the first power levels of a room as set, not as a change from zero', () => {
    expect(textOf({ users: { [ME]: 100 } })).toBe("* Lain set the room's power levels");
    expect(textOf({ users: { [ME]: 100 } }, {})).toBe("* Lain set the room's power levels");
  });

  it('copes with a users map that is malformed', () => {
    expect(textOf({ users: ['x'] }, { users: 'x', ban: 50 })).toBe('* Lain changed power levels');
    expect(textOf({ users: { [EIRI]: '50' } }, { ban: 50 })).toBe('* Lain changed power levels');
  });
});
