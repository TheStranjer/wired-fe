/**
 * The valibot schemas of what the account store persists (decision 8): the
 * account list and the active-account pointer.
 */

import * as v from 'valibot';

/**
 * One account as stored: exactly the `StoredAccount` fields. The role and the
 * scopes are optional, so records stored before they were kept still parse.
 */
const StoredAccountSchema = v.strictObject({
  key: v.string(),
  origin: v.string(),
  accountId: v.string(),
  handle: v.string(),
  token: v.string(),
  refreshToken: v.optional(v.nullable(v.string()), null),
  expiresAt: v.optional(v.nullable(v.number()), null),
  isAdmin: v.exactOptional(v.boolean()),
  isModerator: v.exactOptional(v.boolean()),
  scopes: v.exactOptional(v.array(v.string())),
});

/** The `list` value; anything else fails and reads as empty. */
export const AccountListSchema = v.array(StoredAccountSchema);

/** The `active` value: a key or null. */
export const ActiveKeySchema = v.nullable(v.string());
