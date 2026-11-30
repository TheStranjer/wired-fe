/**
 * Which of an account's own devices the Olm machine trusts (WFE-402): the
 * `/devices` window's verified mark. A device counts as verified when the
 * account's cross-signing identity vouches for it (`isCrossSigningTrusted`),
 * which is what verifying it by emoji makes true; this session counts only
 * once it has been verified itself, not because it trusts itself.
 */
import { machineOf } from './verificationFlow';
import { loadCrypto } from '../../crypto/load';

/**
 * The trust of each device of {@link userId} the account's machine knows, by
 * device id. Null when the machine is not open (another tab holds it, or it
 * failed to start) or cannot say.
 */
export async function deviceTrust(
  accountKey: string,
  userId: string,
): Promise<ReadonlyMap<string, boolean> | null> {
  try {
    const machine = await machineOf(accountKey);
    if (machine === null) {
      return null;
    }
    const crypto = await loadCrypto();
    const devices = await machine.getUserDevices(new crypto.UserId(userId));
    return new Map(
      devices
        .devices()
        .map((device) => [device.deviceId.toString(), device.isCrossSigningTrusted()]),
    );
  } catch {
    return null;
  }
}
