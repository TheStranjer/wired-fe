import { describe, expect, it } from 'vitest';

import { canPingRoom, canRedactOthers, canSend, powerLevel } from './matrixRoomPower';
import { CREATOR, roomWith, stateOf } from '../test/matrixRoom';

const ALICE = '@alice:example.org';
const create = stateOf('m.room.create', { room_version: '10' });
const levels = (content: Record<string, unknown>): ReturnType<typeof stateOf> =>
  stateOf('m.room.power_levels', content);
const message = { eventType: 'm.room.message', isState: false } as const;
const topic = { eventType: 'm.room.topic', isState: true } as const;

describe('powerLevel without a power-levels event', () => {
  it('gives the creator 100 and everyone else 0', () => {
    const room = roomWith(create);

    expect(powerLevel(room, CREATOR)).toBe(100);
    expect(powerLevel(room, ALICE)).toBe(0);
  });

  it('gives everyone 0 when the room has no create event either', () => {
    expect(powerLevel(roomWith(), CREATOR)).toBe(0);
  });

  it('lets anyone send anything', () => {
    const room = roomWith(create);

    expect(canSend(room, ALICE, topic)).toBe(true);
    expect(canSend(room, ALICE, message)).toBe(true);
  });
});

describe('powerLevel with a power-levels event', () => {
  it('reads the user, then users_default, then 0', () => {
    const room = roomWith(create, levels({ users: { [ALICE]: 50 }, users_default: 10 }));

    expect(powerLevel(room, ALICE)).toBe(50);
    expect(powerLevel(room, '@bob:example.org')).toBe(10);
    expect(powerLevel(roomWith(create, levels({})), ALICE)).toBe(0);
  });

  it('accepts a level written as an integer string and ignores any other value', () => {
    const room = roomWith(
      create,
      levels({ users: { [ALICE]: '25', '@bob:example.org': 'high' }, users_default: 1.5 }),
    );

    expect(powerLevel(room, ALICE)).toBe(25);
    expect(powerLevel(room, '@bob:example.org')).toBe(0);
  });

  it('ignores a users field that is not an object, or a name from the prototype', () => {
    expect(powerLevel(roomWith(levels({ users: 'nope' })), ALICE)).toBe(0);
    expect(powerLevel(roomWith(levels({ users: {} })), 'toString')).toBe(0);
  });

  it('does not make the creator powerful unless the event says so', () => {
    expect(powerLevel(roomWith(create, levels({})), CREATOR)).toBe(0);
  });
});

describe('canSend with a power-levels event', () => {
  it('needs 50 for a state event and 0 for a message by default', () => {
    const room = roomWith(create, levels({ users: { [ALICE]: 50 } }));

    expect(canSend(room, ALICE, topic)).toBe(true);
    expect(canSend(room, '@bob:example.org', topic)).toBe(false);
    expect(canSend(room, '@bob:example.org', message)).toBe(true);
  });

  it('reads state_default and events_default', () => {
    const room = roomWith(
      create,
      levels({ state_default: 10, events_default: 20, users: { [ALICE]: 15 } }),
    );

    expect(canSend(room, ALICE, topic)).toBe(true);
    expect(canSend(room, ALICE, message)).toBe(false);
  });

  it('lets the events map override the defaults for its own types', () => {
    const room = roomWith(
      create,
      levels({ events: { 'm.room.topic': 0, 'm.room.message': 100 }, users: { [ALICE]: 5 } }),
    );

    expect(canSend(room, ALICE, topic)).toBe(true);
    expect(canSend(room, ALICE, message)).toBe(false);
  });
});

describe('powerLevel in room version 12', () => {
  const v12 = stateOf('m.room.create', {
    room_version: '12',
    additional_creators: [ALICE, 7],
  });

  it('puts the creators above every level', () => {
    const room = roomWith(v12, levels({ users_default: 100 }));

    expect(powerLevel(room, CREATOR)).toBe(Number.POSITIVE_INFINITY);
    expect(powerLevel(room, ALICE)).toBe(Number.POSITIVE_INFINITY);
    expect(powerLevel(room, '@bob:example.org')).toBe(100);
    expect(canSend(room, CREATOR, { eventType: 'm.room.tombstone', isState: true })).toBe(true);
  });

  it('keeps other versions, and versions that are not numbers, bounded', () => {
    expect(
      powerLevel(roomWith(stateOf('m.room.create', { room_version: '11' }), levels({})), CREATOR),
    ).toBe(0);
    expect(
      powerLevel(
        roomWith(stateOf('m.room.create', { room_version: 'org.x' }), levels({})),
        CREATOR,
      ),
    ).toBe(0);
    expect(powerLevel(roomWith(stateOf('m.room.create', {}), levels({})), CREATOR)).toBe(0);
  });

  it('ignores additional_creators that is not a list', () => {
    const room = roomWith(
      stateOf('m.room.create', { room_version: '12', additional_creators: 'x' }),
      levels({}),
    );

    expect(powerLevel(room, ALICE)).toBe(0);
  });
});

describe(canPingRoom, () => {
  it('asks for level 50 unless the power levels say otherwise', () => {
    const room = roomWith(create, levels({ users: { [ALICE]: 50 } }));

    expect(canPingRoom(room, ALICE)).toBe(true);
    expect(canPingRoom(room, '@bob:example.org')).toBe(false);
    expect(canPingRoom(roomWith(create), CREATOR)).toBe(true);
    expect(canPingRoom(roomWith(create), ALICE)).toBe(false);
  });

  it('reads notifications.room from the power levels', () => {
    const room = roomWith(create, levels({ notifications: { room: 0 } }));
    const strict = roomWith(
      create,
      levels({ notifications: { room: 100 }, users: { [ALICE]: 50 } }),
    );

    expect(canPingRoom(room, ALICE)).toBe(true);
    expect(canPingRoom(strict, ALICE)).toBe(false);
  });
});

describe(canRedactOthers, () => {
  it('lets the creator of a room with no power levels, and nobody else', () => {
    const room = roomWith(create);

    expect(canRedactOthers(room, CREATOR)).toBe(true);
    expect(canRedactOthers(room, ALICE)).toBe(false);
  });

  it('asks for level 50 when the power levels leave redact out', () => {
    const room = roomWith(create, levels({ users: { [ALICE]: 50 } }));

    expect(canRedactOthers(room, ALICE)).toBe(true);
    expect(canRedactOthers(room, CREATOR)).toBe(false);
  });

  it('asks for the level the room sets', () => {
    const room = roomWith(create, levels({ redact: 10, users: { [ALICE]: 10 } }));

    expect(canRedactOthers(room, ALICE)).toBe(true);
    expect(canRedactOthers(room, CREATOR)).toBe(false);
  });
});
