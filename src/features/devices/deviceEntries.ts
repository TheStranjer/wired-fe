/**
 * The rows of the devices window (WFE-402): the homeserver's sessions joined
 * with what the Olm machine says of each, this session first and the others
 * by when they were last seen. Pure; the window and its tests share it.
 */

import type { MatrixDevice } from '../../api/matrix/deviceList';

/** One session as the window lists it. */
export type DeviceEntry = {
  readonly deviceId: string;
  /** The name its owner gave it; null when it has none. */
  readonly name: string | null;
  /** When the homeserver last saw it, in ms since the epoch; null when it never did. */
  readonly lastSeen: number | null;
  /** Whether the machine trusts it; null while the machine cannot say. */
  readonly verified: boolean | null;
  /** Whether it is the session the window runs in. */
  readonly current: boolean;
};

/** Orders others by recency: the later seen first, a session never seen last, ties by id. */
function byRecency(a: DeviceEntry, b: DeviceEntry): number {
  const seen = (b.lastSeen ?? -1) - (a.lastSeen ?? -1);
  return seen === 0 ? a.deviceId.localeCompare(b.deviceId) : seen;
}

/**
 * The entries of {@link devices}: {@link ownDeviceId} first, then the rest by
 * last seen, newest first. {@link trust} says which the machine trusts, by
 * device id; null (the machine is not open) leaves every mark unknown, and a
 * device the machine has not heard of is unverified.
 */
export function deviceEntries(
  devices: readonly MatrixDevice[],
  trust: ReadonlyMap<string, boolean> | null,
  ownDeviceId: string,
): readonly DeviceEntry[] {
  const entries = devices.map((device) => ({
    deviceId: device.deviceId,
    name: device.displayName === '' ? null : device.displayName,
    lastSeen: device.lastSeenTs,
    verified: trust === null ? null : (trust.get(device.deviceId) ?? false),
    current: device.deviceId === ownDeviceId,
  }));
  return [
    ...entries.filter((entry) => entry.current),
    ...entries.filter((entry) => !entry.current).toSorted(byRecency),
  ];
}
