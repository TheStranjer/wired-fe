/**
 * The Matrix side of signing out (WFE-394): whether leaving would lose
 * encrypted history, and the clean-up that leaving does.
 *
 * History is safe only when the account has both secret storage (the
 * `m.secret_storage.default_key` account data, so a recovery key can restore
 * the cross-signing keys) and an active server-side key backup (so the room
 * keys survive). Anything that cannot be found out counts as missing: the
 * warning is cheap, lost history is not.
 *
 * Only a sign-out the user asks for comes through here. A token expiry that
 * forces the account out (`accountExpired`, ../state/refreshSession) never
 * deletes the crypto store: the user may sign back in as the same device, and
 * its keys stay valid only if the store is still there.
 */
import { forgetCryptoStore, machineFor } from './crypto/machineOwner';
import { type MatrixSession, matrixSessionFor } from './session';
import { getAccountData } from '../api/matrix/accountData';
import { logoutDevice } from '../api/matrix/logout';
import type { MatrixSignOutCalls } from '../lib/matrixSignOut';
import type { RefreshDeps } from '../state/refreshSession';

/** The account data that names the default secret-storage key. */
const DEFAULT_KEY_TYPE = 'm.secret_storage.default_key';

/** Whether the account has secret storage: a default key is named in its account data. */
async function hasSecretStorage(session: MatrixSession): Promise<boolean> {
  const data = await getAccountData(session, { userId: session.userId, type: DEFAULT_KEY_TYPE });
  return data.ok && typeof data.value['key'] === 'string';
}

/** Whether the account's open machine says a key backup is active; false when that is unknown. */
async function hasActiveBackup(accountKey: string): Promise<boolean> {
  const opening = machineFor(accountKey);
  if (opening === null) {
    return false;
  }
  try {
    return await (await opening).isBackupEnabled();
  } catch {
    return false;
  }
}

/** Whether signing out of {@link accountKey} would lose encrypted history. */
async function signOutRisk(deps: RefreshDeps, accountKey: string): Promise<boolean> {
  const session = matrixSessionFor(deps, accountKey);
  if (session === null) {
    return false;
  }
  const [storage, backup] = await Promise.all([
    hasSecretStorage(session),
    hasActiveBackup(accountKey),
  ]);
  return !storage || !backup;
}

/**
 * Leaves Matrix on {@link accountKey}: logs the device out on the server (an
 * answer of any kind is ignored), then closes the machine, releases its lock
 * and deletes its store. False when another tab holds the store.
 */
async function leaveMatrix(deps: RefreshDeps, accountKey: string): Promise<boolean> {
  const session = matrixSessionFor(deps, accountKey);
  if (session !== null) {
    await logoutDevice(session);
  }
  return await forgetCryptoStore(accountKey);
}

/** The calls `/account logout` makes, bound to {@link deps}. */
export function matrixSignOutCalls(deps: RefreshDeps): MatrixSignOutCalls {
  return {
    risk: async (accountKey) => await signOutRisk(deps, accountKey),
    leave: async (accountKey) => await leaveMatrix(deps, accountKey),
  };
}
