/**
 * What the Olm machine is told about a room before it shares a room key
 * (WFE-391): the library's session settings from the room's `m.room.encryption`
 * and `m.room.history_visibility` events, and who the key goes to.
 */
import type { CryptoModule } from '../../crypto/load';
import { t } from '../../i18n/translate';
import { type Result, err, ok } from '../../lib/result';
import { invited, joined } from '../../state/matrixMembers';
import {
  type HistoryVisibility,
  encryptionSettings,
  historyVisibility,
} from '../../state/matrixRoomInfo';
import type { MatrixRoom } from '../../state/matrixSyncRoom';

/** The algorithm of `m.room.encryption` this client encrypts with. */
const MEGOLM = 'm.megolm.v1.aes-sha2';

/**
 * Who the room key is shared with, as the library says it: every device of the
 * room's members, including those of users this account has not verified
 * (Element's default); only a verified user's unsigned device or replaced
 * identity stops the share. The one place to change that choice.
 */
function sharingStrategy(
  lib: CryptoModule,
): ReturnType<CryptoModule['CollectStrategy']['errorOnUnverifiedUserProblem']> {
  return lib.CollectStrategy.errorOnUnverifiedUserProblem();
}

/** The library's value of each history visibility. */
function visibilityOf(
  lib: CryptoModule,
  visibility: HistoryVisibility,
): CryptoModule['HistoryVisibility'][keyof CryptoModule['HistoryVisibility']] {
  const { HistoryVisibility: library } = lib;
  const values = {
    invited: library.Invited,
    joined: library.Joined,
    shared: library.Shared,
    world_readable: library.WorldReadable,
  };
  return values[visibility];
}

/** The library's settings of a room's sessions. */
export type Settings = InstanceType<CryptoModule['EncryptionSettings']>;

/** The library's settings for the room's sessions, or why the room cannot be encrypted for. */
export function settingsFor(lib: CryptoModule, room: MatrixRoom): Result<Settings, string> {
  const info = encryptionSettings(room.state);
  if (info === null) {
    return err(t('matrix.send_encryption_not_ready'));
  }
  if (info.algorithm !== MEGOLM) {
    return err(t('matrix.send_encryption_unsupported', { algorithm: info.algorithm }));
  }
  const settings = new lib.EncryptionSettings();
  settings.algorithm = lib.EncryptionAlgorithm.MegolmV1AesSha2;
  settings.historyVisibility = visibilityOf(lib, historyVisibility(room.state));
  settings.rotationPeriod = BigInt(info.rotationPeriodMs) * 1000n;
  settings.rotationPeriodMessages = BigInt(info.rotationPeriodMsgs);
  settings.sharingStrategy = sharingStrategy(lib);
  return ok(settings);
}

/** The members the room key goes to: the joined, and the invited when history is not for joined members only. */
export function recipients(room: MatrixRoom): readonly string[] {
  const here = joined(room.members);
  return historyVisibility(room.state) === 'joined' ? here : [...here, ...invited(room.members)];
}

/** Fresh library user ids; the library invalidates the ones a call is given, so each call gets its own. */
export function userIds(
  lib: CryptoModule,
  ids: readonly string[],
): InstanceType<CryptoModule['UserId']>[] {
  return ids.map((id) => new lib.UserId(id));
}
