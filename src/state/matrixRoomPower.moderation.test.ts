/**
 * Tests for the moderation checks of the power model (WFE-373): the level an
 * invite, kick, ban or unban asks (the spec's defaults when the room leaves
 * it out, none at all without a power-levels event), the target the user must
 * outrank, and the level a state event asks.
 */
import { describe, expect, it } from 'vitest';

import { moderationRefusal, sendRefusal } from './matrixRoomPower';
import { CREATOR, roomWith, stateOf } from '../test/matrixRoom';

const ALICE = '@alice:example.org';
const BOB = '@bob:example.org';
const levels = (content: Record<string, unknown>): ReturnType<typeof stateOf> =>
  stateOf('m.room.power_levels', content);
const topic = { eventType: 'm.room.topic', isState: true } as const;

describe(moderationRefusal, () => {
  it('lets the creator of a room without power levels do anything to anyone', () => {
    const room = roomWith(stateOf('m.room.create', { room_version: '10' }));

    for (const action of ['invite', 'kick', 'ban', 'unban'] as const) {
      expect(moderationRefusal(room, CREATOR, { action, target: BOB })).toBeNull();
    }
  });

  it('asks nothing of an invite beyond level 0 and does not compare with the target', () => {
    const room = roomWith(levels({ users: { [ALICE]: 0, [BOB]: 100 } }));

    expect(moderationRefusal(room, ALICE, { action: 'invite', target: BOB })).toBeNull();
  });

  it('asks 50 of a kick and a ban when the room does not say', () => {
    const room = roomWith(levels({ users: { [ALICE]: 49, [CREATOR]: 50 } }));

    expect(moderationRefusal(room, ALICE, { action: 'kick', target: BOB })).toStrictEqual({
      reason: 'level',
      needed: 50,
      have: 49,
    });
    expect(moderationRefusal(room, ALICE, { action: 'ban', target: BOB })).toStrictEqual({
      reason: 'level',
      needed: 50,
      have: 49,
    });
    expect(moderationRefusal(room, CREATOR, { action: 'kick', target: BOB })).toBeNull();
  });

  it('reads the invite, kick and ban levels the room sets', () => {
    const room = roomWith(levels({ invite: 20, kick: 30, ban: 40, users: { [ALICE]: 35 } }));

    expect(moderationRefusal(room, ALICE, { action: 'invite', target: BOB })).toBeNull();
    expect(moderationRefusal(room, ALICE, { action: 'kick', target: BOB })).toBeNull();
    expect(moderationRefusal(room, ALICE, { action: 'ban', target: BOB })).toStrictEqual({
      reason: 'level',
      needed: 40,
      have: 35,
    });
  });

  it('asks an unban for the ban level and the kick level', () => {
    const room = roomWith(levels({ ban: 10, kick: 60, users: { [ALICE]: 50 } }));

    expect(moderationRefusal(room, ALICE, { action: 'unban', target: BOB })).toStrictEqual({
      reason: 'level',
      needed: 60,
      have: 50,
    });
  });

  it('refuses a target who is not below the user, but not one who is', () => {
    const room = roomWith(levels({ users: { [ALICE]: 60, [BOB]: 60, [CREATOR]: 10 } }));

    expect(moderationRefusal(room, ALICE, { action: 'ban', target: BOB })).toStrictEqual({
      reason: 'outranked',
      theirs: 60,
      have: 60,
    });
    expect(moderationRefusal(room, ALICE, { action: 'ban', target: CREATOR })).toBeNull();
  });
});

describe(sendRefusal, () => {
  it('is null when the user may send the event', () => {
    expect(sendRefusal(roomWith(), ALICE, topic)).toBeNull();
  });

  it('names the level the event asks and the level the user has', () => {
    const room = roomWith(levels({ users: { [ALICE]: 20 } }));

    expect(sendRefusal(room, ALICE, topic)).toStrictEqual({
      reason: 'level',
      needed: 50,
      have: 20,
    });
  });
});
