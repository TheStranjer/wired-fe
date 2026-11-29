/**
 * Tests the key-backup endpoints: version create, read, update and delete, and
 * the room-key read and write at the three scopes, each with its body passed
 * through unchanged and its raw answer returned.
 */
import { describe, expect, it } from 'vitest';

import {
  createBackupVersion,
  deleteBackupVersion,
  getBackedUpKeys,
  getBackupVersion,
  putBackedUpKeys,
  updateBackupVersion,
} from './keyBackup';
import { recordCalls } from '../../test/matrixCalls';

const BASE = 'https://matrix.example';
const SESSION = { baseUrl: BASE, token: 'tok' };
const BODY = '{ "algorithm" :"m.megolm_backup.v1.curve25519-aes-sha2",\n"auth_data":{} }';
const ANSWER = '{"version" : "1"}';
const RAW = { ok: true, value: { status: 200, body: ANSWER } };

describe(createBackupVersion, () => {
  it('posts the body to /v3/room_keys/version', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await expect(createBackupVersion(SESSION, BODY)).resolves.toStrictEqual(RAW);

    expect(seen).toMatchObject([
      { method: 'POST', path: '/_matrix/client/v3/room_keys/version', body: BODY },
    ]);
  });
});

describe(getBackupVersion, () => {
  it('gets the current version without a version segment', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await expect(getBackupVersion(SESSION, null)).resolves.toStrictEqual(RAW);

    expect(seen).toMatchObject([
      { method: 'GET', path: '/_matrix/client/v3/room_keys/version', body: '' },
    ]);
  });

  it('gets one version by its segment', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await getBackupVersion(SESSION, '2');

    expect(seen).toMatchObject([{ method: 'GET', path: '/_matrix/client/v3/room_keys/version/2' }]);
  });
});

describe(updateBackupVersion, () => {
  it('puts the body to /v3/room_keys/version/{version}', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await expect(updateBackupVersion(SESSION, { version: '2', body: BODY })).resolves.toStrictEqual(
      RAW,
    );

    expect(seen).toMatchObject([
      { method: 'PUT', path: '/_matrix/client/v3/room_keys/version/2', body: BODY },
    ]);
  });
});

describe(deleteBackupVersion, () => {
  it('deletes /v3/room_keys/version/{version}', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await expect(deleteBackupVersion(SESSION, '2')).resolves.toStrictEqual(RAW);

    expect(seen).toMatchObject([
      { method: 'DELETE', path: '/_matrix/client/v3/room_keys/version/2' },
    ]);
  });
});

describe(getBackedUpKeys, () => {
  it('gets all keys of a version', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await expect(getBackedUpKeys(SESSION, { version: '1' })).resolves.toStrictEqual(RAW);

    expect(seen).toMatchObject([
      { method: 'GET', path: '/_matrix/client/v3/room_keys/keys', search: '?version=1' },
    ]);
  });

  it('gets the keys of one room, percent-encoding its id', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await getBackedUpKeys(SESSION, { version: '1', roomId: '!r:example.org' });

    expect(seen).toMatchObject([
      { path: '/_matrix/client/v3/room_keys/keys/!r%3Aexample.org', search: '?version=1' },
    ]);
  });

  it('gets one session of a room', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await getBackedUpKeys(SESSION, { version: '1', roomId: '!r:b', sessionId: 'sess/1' });

    expect(seen).toMatchObject([
      { path: '/_matrix/client/v3/room_keys/keys/!r%3Ab/sess%2F1', search: '?version=1' },
    ]);
  });
});

describe(putBackedUpKeys, () => {
  it('puts the body to the keys of a version', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await expect(putBackedUpKeys(SESSION, { version: '1', body: BODY })).resolves.toStrictEqual(
      RAW,
    );

    expect(seen).toMatchObject([
      {
        method: 'PUT',
        path: '/_matrix/client/v3/room_keys/keys',
        search: '?version=1',
        body: BODY,
      },
    ]);
  });

  it('puts the body to one session of a room', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await putBackedUpKeys(SESSION, { version: '1', roomId: '!r:b', sessionId: 's', body: BODY });

    expect(seen).toMatchObject([
      { method: 'PUT', path: '/_matrix/client/v3/room_keys/keys/!r%3Ab/s', body: BODY },
    ]);
  });
});
