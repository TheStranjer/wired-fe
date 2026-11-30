/**
 * Reads the answers of the key-backup version endpoints (WFE-397): the text of
 * `GET /v3/room_keys/version` and of `POST /v3/room_keys/version` is parsed
 * with valibot before anything else sees it. Only the one algorithm this client
 * speaks, `m.megolm_backup.v1.curve25519-aes-sha2`, is accepted.
 */
import * as v from 'valibot';

import type { RawResponse } from './raw';

/** The one backup algorithm this client speaks. */
export const BACKUP_ALGORITHM = 'm.megolm_backup.v1.curve25519-aes-sha2';

/** The backup version the server holds. */
export type BackupInfo = {
  readonly version: string;
  /** The base64 public key of the version's `auth_data`. */
  readonly publicKey: string;
};

/** `GET /v3/room_keys/version`: the current version. */
const InfoSchema = v.pipe(
  v.object({
    version: v.string(),
    algorithm: v.literal(BACKUP_ALGORITHM),
    auth_data: v.object({ public_key: v.string() }),
  }),
  v.transform((info): BackupInfo => ({
    version: info.version,
    publicKey: info.auth_data.public_key,
  })),
);

/** `POST /v3/room_keys/version`: the new version. */
const CreatedSchema = v.pipe(
  v.object({ version: v.string() }),
  v.transform((created) => created.version),
);

/** The JSON value of {@link text}, or null when it is not JSON. */
export function decode(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The backup version {@link raw} describes; null when it is not one this client can use. */
export function readBackupInfo(raw: RawResponse): BackupInfo | null {
  const parsed = v.safeParse(InfoSchema, decode(raw.body));
  return parsed.success ? parsed.output : null;
}

/** The number of keys the backup version {@link raw} describes holds; null when the answer has no count. */
export function readBackupCount(raw: RawResponse): number | null {
  const parsed = v.safeParse(v.object({ count: v.number() }), decode(raw.body));
  return parsed.success ? parsed.output.count : null;
}

/** The version id the server made for a create call; null when its answer has none. */
export function readCreatedVersion(raw: RawResponse): string | null {
  const parsed = v.safeParse(CreatedSchema, decode(raw.body));
  return parsed.success ? parsed.output : null;
}
