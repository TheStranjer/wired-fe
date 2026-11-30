/**
 * A fake machine for the recovery unlock tests (WFE-396): it holds the
 * cross-signing keys after the import and signs its device.
 */
import { vi } from 'vitest';

import { SIGNATURES, machine } from './crossSigningFakes';

/** A machine that holds the keys after the import (unless {@link held} is false) and signs its device with {@link signature}. */
export function restoring(
  signature: unknown = SIGNATURES,
  held = true,
): ReturnType<typeof machine> {
  const status = { hasMaster: held, hasSelfSigning: true, hasUserSigning: true, free: vi.fn() };
  const device = { verify: vi.fn().mockResolvedValue(signature), free: vi.fn() };
  return machine({
    deviceId: 'DEVICE',
    importCrossSigningKeys: vi.fn().mockResolvedValue(status),
    getDevice: vi.fn().mockResolvedValue(device),
  });
}
