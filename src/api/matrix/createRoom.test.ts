/**
 * Tests `createRoom` against the spec's example request and answer
 * (fixtures/matrix/create_room.json).
 */
import { describe, expect, it } from 'vitest';

import { createRoom } from './createRoom';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import created from '../fixtures/matrix/create_room.json';

describe(createRoom, () => {
  it('posts the spec example under the wire names and returns the room id', async () => {
    const calls = answerMatrix(created);

    const result = await createRoom(MATRIX_SESSION, {
      preset: 'public_chat',
      roomAliasName: 'thepub',
      name: 'The Grand Duke Pub',
      topic: 'All about happy hour',
      creationContent: { 'm.federate': false },
    });

    expect(calls).toStrictEqual([
      {
        method: 'POST',
        path: '/v3/createRoom',
        search: '',
        body: {
          preset: 'public_chat',
          room_alias_name: 'thepub',
          name: 'The Grand Duke Pub',
          topic: 'All about happy hour',
          creation_content: { 'm.federate': false },
        },
      },
    ]);
    expect(result).toStrictEqual({ ok: true, value: '!sefiuhWgwghwWgh:example.com' });
  });

  it('maps every other option onto its wire name', async () => {
    const calls = answerMatrix(created);

    await createRoom(MATRIX_SESSION, {
      visibility: 'private',
      invite: ['@bob:example.org'],
      isDirect: true,
      roomVersion: '11',
      initialState: [{ type: 'm.room.topic', state_key: '', content: { topic: 'hi' } }],
      powerLevelContentOverride: { users_default: 0 },
    });

    expect(calls[0]?.body).toStrictEqual({
      visibility: 'private',
      invite: ['@bob:example.org'],
      is_direct: true,
      room_version: '11',
      initial_state: [{ type: 'm.room.topic', state_key: '', content: { topic: 'hi' } }],
      power_level_content_override: { users_default: 0 },
    });
  });
});
