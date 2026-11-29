/**
 * Tests the device-management endpoints: bodies go out unchanged, answers come
 * back raw, and deleting a device surfaces the 401 user-interactive-auth demand.
 */
import { describe, expect, it } from 'vitest';

import { deleteDevice, getDevice, listDevices, updateDevice } from './devices';
import { recordCalls } from '../../test/matrixCalls';
import uiaFixture from '../fixtures/matrix/uia_required.json';

const BASE = 'https://matrix.example';
const SESSION = { baseUrl: BASE, token: 'tok' };
const ANSWER = '{"device_id" : "QBUAZIFURK"}';
const RAW = { ok: true, value: { status: 200, body: ANSWER } };

describe(listDevices, () => {
  it('gets /v3/devices and returns the raw answer', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await expect(listDevices(SESSION)).resolves.toStrictEqual(RAW);

    expect(seen).toMatchObject([{ method: 'GET', path: '/_matrix/client/v3/devices', body: '' }]);
  });
});

describe(getDevice, () => {
  it('gets /v3/devices/{deviceId}, percent-encoded', async () => {
    const seen = recordCalls(BASE, () => new Response(ANSWER, { status: 200 }));

    await expect(getDevice(SESSION, 'A/B')).resolves.toStrictEqual(RAW);

    expect(seen).toMatchObject([{ method: 'GET', path: '/_matrix/client/v3/devices/A%2FB' }]);
  });
});

describe(updateDevice, () => {
  it('puts the body to /v3/devices/{deviceId}', async () => {
    const seen = recordCalls(BASE, () => new Response('{ }', { status: 200 }));
    const body = '{ "display_name" :"My phone" }';

    const result = await updateDevice(SESSION, { deviceId: 'DEV', body });

    expect(result).toStrictEqual({ ok: true, value: { status: 200, body: '{ }' } });
    expect(seen).toMatchObject([{ method: 'PUT', path: '/_matrix/client/v3/devices/DEV', body }]);
  });
});

describe(deleteDevice, () => {
  it('deletes /v3/devices/{deviceId} with the auth body unchanged', async () => {
    const seen = recordCalls(BASE, () => new Response('{ }', { status: 200 }));
    const body = '{ "auth" :{"type":"m.login.password"} }';

    const result = await deleteDevice(SESSION, { deviceId: 'DEV', body });

    expect(result).toStrictEqual({ ok: true, value: { kind: 'done', status: 200, body: '{ }' } });
    expect(seen).toMatchObject([
      { method: 'DELETE', path: '/_matrix/client/v3/devices/DEV', body },
    ]);
  });

  it('returns uiaRequired for the 401 of a first try without a body', async () => {
    const seen = recordCalls(BASE, () => new Response(JSON.stringify(uiaFixture), { status: 401 }));

    const result = await deleteDevice(SESSION, { deviceId: 'DEV' });

    expect(result).toMatchObject({ ok: true, value: { kind: 'uiaRequired', session: 'xxxxxxyz' } });
    expect(seen).toMatchObject([{ body: '', contentType: null }]);
  });
});
