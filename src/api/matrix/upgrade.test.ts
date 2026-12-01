/**
 * Tests `upgradeRoom` and `getDefaultRoomVersion` against the spec's example
 * answers.
 */
import { describe, expect, it } from 'vitest';

import { getDefaultRoomVersion } from './roomVersions';
import { upgradeRoom } from './upgrade';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';

describe(upgradeRoom, () => {
  it('posts the new version to the encoded room path and returns the replacement id', async () => {
    const calls = answerMatrix({ replacement_room: '!new:example.com' });

    const result = await upgradeRoom(MATRIX_SESSION, {
      roomId: '!old:example.com',
      newVersion: '11',
    });

    expect(calls).toStrictEqual([
      {
        method: 'POST',
        path: '/v3/rooms/!old%3Aexample.com/upgrade',
        search: '',
        body: { new_version: '11' },
      },
    ]);
    expect(result).toStrictEqual({ ok: true, value: '!new:example.com' });
  });

  it('fails on an answer without a replacement room', async () => {
    answerMatrix({});

    const result = await upgradeRoom(MATRIX_SESSION, {
      roomId: '!old:example.com',
      newVersion: '11',
    });

    expect(result.ok).toBe(false);
  });
});

describe(getDefaultRoomVersion, () => {
  it('reads the default room version out of the capabilities', async () => {
    const calls = answerMatrix({
      capabilities: {
        'm.room_versions': { default: '11', available: { '10': 'stable', '11': 'stable' } },
      },
    });

    const result = await getDefaultRoomVersion(MATRIX_SESSION);

    expect(calls).toStrictEqual([
      { method: 'GET', path: '/v3/capabilities', search: '', body: null },
    ]);
    expect(result).toStrictEqual({ ok: true, value: '11' });
  });

  it('fails on capabilities that list no room versions', async () => {
    answerMatrix({ capabilities: {} });

    const result = await getDefaultRoomVersion(MATRIX_SESSION);

    expect(result.ok).toBe(false);
  });
});
