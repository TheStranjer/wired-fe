/**
 * Sets recovery up for an account by its key (WFE-392): finds the account's
 * open machine and hands it to ./recovery. The window and the offer know only
 * the account, never the machine. Once recovery stands, the account's key
 * backup is set up with the new secret-storage key (WFE-397).
 */
import { ensureBackup } from './backup';
import { machineFor, machineStateFor } from './machineOwner';
import { setUpRecovery } from './recovery';
import type { MatrixSession } from '../../api/matrix/request';
import { decodeRecoveryKey } from '../../crypto/recoveryKey';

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
  const opened = machineStateFor(accountKey) === 'open' ? machineFor(accountKey) : null;
  const machine = (await opened?.catch(() => null)) ?? null;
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
