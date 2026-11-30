/**
 * Tests for the typed device calls (WFE-356): the spec's list example mapped
 * onto devices, one device, and removing one.
 */
import { describe, expect, it } from 'vitest';

import { fetchDevice, fetchDevices, removeDevice } from './deviceList';
import { MATRIX_SESSION, answerMatrix } from '../../test/matrixCalls';
import devices from '../fixtures/matrix/devices.json';

const PHONE = {
  deviceId: 'QBUAZIFURK',
  displayName: "Alice's mobile phone",
  lastSeenIp: '1.2.3.4',
  lastSeenTs: 1474491775024,
};

describe(fetchDevices, () => {
  it('gets /v3/devices and maps every device, absent fields null', async () => {
    const calls = answerMatrix(devices);

    const result = await fetchDevices(MATRIX_SESSION);

    expect(calls).toStrictEqual([{ method: 'GET', path: '/v3/devices', search: '', body: null }]);
    expect(result).toStrictEqual({
      ok: true,
      value: [PHONE, { deviceId: 'BARE', displayName: null, lastSeenIp: null, lastSeenTs: null }],
    });
  });

  it('fails with parse for a body that is not a device list', async () => {
    answerMatrix({ devices: 'many' });

    await expect(fetchDevices(MATRIX_SESSION)).resolves.toMatchObject({
      ok: false,
      error: { kind: 'parse' },
    });
  });
});

describe(fetchDevice, () => {
  it('gets the device, its id percent-encoded', async () => {
    const calls = answerMatrix(devices.devices[0]);

    const result = await fetchDevice(MATRIX_SESSION, 'A/B');

    expect(calls).toMatchObject([{ method: 'GET', path: '/v3/devices/A%2FB' }]);
    expect(result).toStrictEqual({ ok: true, value: PHONE });
  });

  it('returns the Matrix error of a device the account lacks', async () => {
    answerMatrix({ errcode: 'M_NOT_FOUND', error: 'Unknown device' }, 404);

    await expect(fetchDevice(MATRIX_SESSION, 'GONE')).resolves.toMatchObject({
      ok: false,
      error: { kind: 'matrix', status: 404 },
    });
  });
});

describe(removeDevice, () => {
  it('deletes the device and returns nothing', async () => {
    const calls = answerMatrix({});

    await expect(removeDevice(MATRIX_SESSION, 'QBUAZIFURK')).resolves.toStrictEqual({
      ok: true,
      value: null,
    });
    expect(calls).toMatchObject([{ method: 'DELETE', path: '/v3/devices/QBUAZIFURK' }]);
  });

  it('returns the error of a refusal', async () => {
    answerMatrix({ errcode: 'M_FORBIDDEN', error: 'No' }, 403);

    await expect(removeDevice(MATRIX_SESSION, 'X')).resolves.toMatchObject({
      ok: false,
      error: { kind: 'matrix', status: 403 },
    });
  });
});
