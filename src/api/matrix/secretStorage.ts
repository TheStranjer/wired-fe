/**
 * Reads the secret storage account data that restoring from a recovery key
 * needs (WFE-396; spec "Secrets"): a key's description
 * (`m.secret_storage.key.<keyId>`) and one secret's copy encrypted under that
 * key (`m.cross_signing.master` and the like, in `encrypted.<keyId>`). The
 * content is hostile until the schemas below have parsed it; anything that
 * does not fit, or cannot be read, is `null`.
 */
import * as v from 'valibot';

import { getAccountData } from './accountData';
import type { MatrixCaller } from './request';

/** The one algorithm a key description may name. */
const ALGORITHM = 'm.secret_storage.v1.aes-hmac-sha2';

/** The check values of a key description. */
const KeyDescriptionSchema = v.object({
  algorithm: v.literal(ALGORITHM),
  iv: v.string(),
  mac: v.string(),
});

/** One secret encrypted under one key. */
const EncryptedSecretSchema = v.object({
  iv: v.string(),
  ciphertext: v.string(),
  mac: v.string(),
});

/** The `encrypted` map of a secret, by key id. */
const SecretSchema = v.object({ encrypted: v.record(v.string(), v.unknown()) });

/** The check values of a key: what tells a right key from a wrong one. */
export type KeyCheck = v.InferOutput<typeof KeyDescriptionSchema>;

/** A secret as it is stored under one key. */
export type StoredSecret = v.InferOutput<typeof EncryptedSecretSchema>;

/** The description of the secret-storage key {@link keyId} of {@link userId}; null when it is missing, unreadable or of another algorithm. */
export async function getKeyCheck(
  session: MatrixCaller,
  userId: string,
  keyId: string,
): Promise<KeyCheck | null> {
  const found = await getAccountData(session, { userId, type: `m.secret_storage.key.${keyId}` });
  const parsed = found.ok ? v.safeParse(KeyDescriptionSchema, found.value) : null;
  return parsed?.success === true ? parsed.output : null;
}

/** The secret {@link type} of {@link userId} as encrypted under {@link keyId}; null when it is missing, unreadable or not stored under that key. */
export async function getStoredSecret(
  session: MatrixCaller,
  target: { readonly userId: string; readonly type: string; readonly keyId: string },
): Promise<StoredSecret | null> {
  const found = await getAccountData(session, { userId: target.userId, type: target.type });
  const secret = found.ok ? v.safeParse(SecretSchema, found.value) : null;
  const copy = secret?.success === true ? secret.output.encrypted[target.keyId] : undefined;
  const parsed = v.safeParse(EncryptedSecretSchema, copy);
  return parsed.success ? parsed.output : null;
}
