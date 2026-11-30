/**
 * Sets recovery up, and unlocks it with the recovery key, for an account by
 * its key (WFE-392, WFE-396): finds the account's open machine and hands it to
 * ./recovery or ./recoveryUnlock. The windows and the offers know only the
 * account, never the machine. Once recovery stands, the account's key backup
 * is set up with the new secret-storage key (WFE-397); so is it once an unlock
 * with the recovery key worked on a new device, and the key restore (WFE-398)
 * follows from there.
 */
import { ensureBackup } from './backup';
import { machineFor, machineStateFor } from './machineOwner';
import { setUpRecovery } from './recovery';
import { type UnlockResult, unlockWithRecoveryKey } from './recoveryUnlock';
import type { MatrixSession } from '../../api/matrix/request';
import type { OlmMachine } from '../../crypto/machine';
import { decodeRecoveryKey } from '../../crypto/recoveryKey';

/** The open machine of {@link accountKey}; null when it is not open or failed to open. */
async function openedMachine(accountKey: string): Promise<OlmMachine | null> {
  const opened = machineStateFor(accountKey) === 'open' ? machineFor(accountKey) : null;
  return (await opened?.catch(() => null)) ?? null;
}

/**
 * Sets up the recovery of {@link accountKey} as {@link userId} over
 * {@link session}; the recovery key to show, or null when there is no session,
 * the account's machine is not open, this device lacks the cross-signing keys
 * or the server refused a write. Never rejects.
 */
export async function startRecovery(
  accountKey: string,
  session: MatrixSession | null,
  userId: string,
): Promise<string | null> {
  if (session === null) {
    return null;
  }
  const machine = await openedMachine(accountKey);
  if (machine === null) {
    return null;
  }
  const target = { accountKey, userId, machine, session };
  const recoveryKey = await setUpRecovery(target).catch(() => null);
  const secretKey = recoveryKey === null ? null : decodeRecoveryKey(recoveryKey);
  if (secretKey !== null) {
    await ensureBackup(target, secretKey);
  }
  return recoveryKey;
}

/**
 * Verifies this device with the recovery key {@link text} for
 * {@link accountKey} as {@link user}'s id over {@link session}; `failed` when
 * there is no session or the account's machine is not open. Never rejects.
 */
export async function startUnlock(
  accountKey: string,
  session: MatrixSession | null,
  user: { readonly userId: string; readonly text: string },
): Promise<UnlockResult> {
  const machine = session === null ? null : await openedMachine(accountKey);
  if (session === null || machine === null) {
    return 'failed';
  }
  const target = { accountKey, userId: user.userId, machine, session };
  const result = await unlockWithRecoveryKey(target, user.text);
  const secretKey = result === 'unlocked' ? decodeRecoveryKey(user.text) : null;
  if (secretKey !== null) {
    await ensureBackup(target, secretKey);
    secretKey.fill(0);
  }
  return result;
}
