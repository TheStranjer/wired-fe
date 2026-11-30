/** Tests the rows of the devices window: this session first, the rest newest-seen first, and the verified marks. */
import { describe, expect, it } from 'vitest';

import { deviceEntries } from './deviceEntries';
import type { MatrixDevice } from '../../api/matrix/deviceList';

/** A device of {@link deviceId} last seen at {@link lastSeen}. */
function device(
  deviceId: string,
  lastSeen: number | null,
  displayName: string | null = null,
): MatrixDevice {
  return { deviceId, displayName, lastSeenIp: null, lastSeenTs: lastSeen };
}

const DEVICES = [
  device('OLD', 100, 'Old phone'),
  device('NEVER', null),
  device('OWN', 50, 'This browser'),
  device('NEW', 900),
  device('ALSO_NEVER', null),
];

describe(deviceEntries, () => {
  it('lists this session first, then the others newest seen first, never seen last by id', () => {
    const ids = deviceEntries(DEVICES, null, 'OWN').map((entry) => entry.deviceId);

    expect(ids).toStrictEqual(['OWN', 'NEW', 'OLD', 'ALSO_NEVER', 'NEVER']);
  });

  it('marks only this session as current and keeps names and times', () => {
    const [own, , old] = deviceEntries(DEVICES, null, 'OWN');

    expect(own).toMatchObject({
      deviceId: 'OWN',
      name: 'This browser',
      lastSeen: 50,
      current: true,
    });
    expect(old).toMatchObject({ deviceId: 'OLD', name: 'Old phone', current: false });
  });

  it('leaves the marks unknown while the machine cannot say', () => {
    const marks = deviceEntries(DEVICES, null, 'OWN').map((entry) => entry.verified);

    expect(marks).toStrictEqual([null, null, null, null, null]);
  });

  it('takes the marks from the machine, a device it has not heard of being unverified', () => {
    const trust = new Map([
      ['OWN', true],
      ['OLD', true],
      ['NEW', false],
    ]);

    const marks = deviceEntries(DEVICES, trust, 'OWN').map((entry) => [
      entry.deviceId,
      entry.verified,
    ]);

    expect(marks).toStrictEqual([
      ['OWN', true],
      ['NEW', false],
      ['OLD', true],
      ['ALSO_NEVER', false],
      ['NEVER', false],
    ]);
  });

  it('reads an empty display name as no name', () => {
    const [entry] = deviceEntries([device('A', 1, '')], null, 'A');

    expect(entry?.name).toBeNull();
  });

  it('lists nothing for no devices', () => {
    expect(deviceEntries([], null, 'OWN')).toStrictEqual([]);
  });
});
