import { describe, expect, it } from 'vitest';

import {
  avatarUrl,
  encryptionSettings,
  historyVisibility,
  isDirect,
  isEncrypted,
  joinRule,
  predecessor,
  tombstone,
  topic,
} from './matrixRoomInfo';
import { CREATOR, roomWith, stateOf } from '../test/matrixRoom';

describe(topic, () => {
  it('is the topic text', () => {
    expect(topic(roomWith(stateOf('m.room.topic', { topic: 'Be kind' })))).toBe('Be kind');
  });

  it('is null when it is missing, empty or not text', () => {
    expect(topic(roomWith())).toBeNull();
    expect(topic(roomWith(stateOf('m.room.topic', { topic: '' })))).toBeNull();
    expect(topic(roomWith(stateOf('m.room.topic', { topic: 3 })))).toBeNull();
  });
});

describe(avatarUrl, () => {
  it('is the mxc URI', () => {
    const room = roomWith(stateOf('m.room.avatar', { url: 'mxc://example.org/abc' }));

    expect(avatarUrl(room)).toBe('mxc://example.org/abc');
  });

  it('is null when it is missing, removed or not an mxc URI', () => {
    expect(avatarUrl(roomWith())).toBeNull();
    expect(avatarUrl(roomWith(stateOf('m.room.avatar', {})))).toBeNull();
    expect(
      avatarUrl(roomWith(stateOf('m.room.avatar', { url: 'https://x.test/a.png' }))),
    ).toBeNull();
  });
});

describe(joinRule, () => {
  it('is the rule the event gives', () => {
    expect(joinRule(roomWith(stateOf('m.room.join_rules', { join_rule: 'public' })))).toBe(
      'public',
    );
    expect(
      joinRule(roomWith(stateOf('m.room.join_rules', { join_rule: 'knock_restricted' }))),
    ).toBe('knock_restricted');
  });

  it('is invite when the room has none or one the spec does not define', () => {
    expect(joinRule(roomWith())).toBe('invite');
    expect(joinRule(roomWith(stateOf('m.room.join_rules', { join_rule: 'open' })))).toBe('invite');
  });
});

describe('encryption', () => {
  const encrypted = roomWith(
    stateOf('m.room.encryption', {
      algorithm: 'm.megolm.v1.aes-sha2',
      rotation_period_ms: 1000,
      rotation_period_msgs: 10,
    }),
  );

  it('is on once the room has an m.room.encryption event', () => {
    expect(isEncrypted(encrypted)).toBe(true);
    expect(isEncrypted(roomWith())).toBe(false);
  });

  it('is on even when the event has an empty content', () => {
    expect(isEncrypted(roomWith(stateOf('m.room.encryption', {})))).toBe(true);
  });

  it('reads the settings', () => {
    expect(encryptionSettings(encrypted)).toStrictEqual({
      algorithm: 'm.megolm.v1.aes-sha2',
      rotationPeriodMs: 1000,
      rotationPeriodMsgs: 10,
    });
  });

  it('uses the spec defaults for what the event leaves out or gets wrong', () => {
    const settings = {
      algorithm: 'm.megolm.v1.aes-sha2',
      rotationPeriodMs: 604_800_000,
      rotationPeriodMsgs: 100,
    };

    expect(encryptionSettings(roomWith(stateOf('m.room.encryption', {})))).toStrictEqual(settings);
    expect(
      encryptionSettings(
        roomWith(
          stateOf('m.room.encryption', { rotation_period_ms: -1, rotation_period_msgs: 'x' }),
        ),
      ),
    ).toStrictEqual(settings);
  });

  it('has no settings in a room that is not encrypted', () => {
    expect(encryptionSettings(roomWith())).toBeNull();
  });
});

describe(isDirect, () => {
  it('is whether the m.direct set lists the room', () => {
    const room = roomWith();

    expect(isDirect(room, new Set(['!room:example.org']))).toBe(true);
    expect(isDirect(room, new Set(['!other:example.org']))).toBe(false);
  });
});

describe(tombstone, () => {
  it('is the replacement room and the message', () => {
    const room = roomWith(
      stateOf('m.room.tombstone', { body: 'Moved', replacement_room: '!new:example.org' }),
    );

    expect(tombstone(room)).toStrictEqual({
      body: 'Moved',
      replacementRoom: '!new:example.org',
      sender: CREATOR,
    });
  });

  it('has an empty message when the event has none', () => {
    const room = roomWith(stateOf('m.room.tombstone', { replacement_room: '!new:example.org' }));

    expect(tombstone(room)?.body).toBe('');
  });

  it('is null when the room was not replaced, or the event names no room', () => {
    expect(tombstone(roomWith())).toBeNull();
    expect(tombstone(roomWith(stateOf('m.room.tombstone', { body: 'x' })))).toBeNull();
  });
});

describe(predecessor, () => {
  it('is the room id of the create event predecessor', () => {
    const room = roomWith(
      stateOf('m.room.create', { predecessor: { room_id: '!old:example.org', event_id: '$e' } }),
    );

    expect(predecessor(room)).toBe('!old:example.org');
  });

  it('is null when the room continues none', () => {
    expect(predecessor(roomWith())).toBeNull();
    expect(predecessor(roomWith(stateOf('m.room.create', {})))).toBeNull();
    expect(predecessor(roomWith(stateOf('m.room.create', { predecessor: 'x' })))).toBeNull();
    expect(predecessor(roomWith(stateOf('m.room.create', { predecessor: {} })))).toBeNull();
  });
});

describe(historyVisibility, () => {
  it.each(['invited', 'joined', 'shared', 'world_readable'] as const)(
    'is %s when the room says so',
    (value) => {
      const room = roomWith(stateOf('m.room.history_visibility', { history_visibility: value }));

      expect(historyVisibility(room)).toBe(value);
    },
  );

  it('is shared, the spec default, when it is missing or unknown', () => {
    expect(historyVisibility(roomWith())).toBe('shared');
    expect(
      historyVisibility(
        roomWith(stateOf('m.room.history_visibility', { history_visibility: 'x' })),
      ),
    ).toBe('shared');
  });
});
