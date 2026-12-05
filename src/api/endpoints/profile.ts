/**
 * The profile editing endpoints, served by Mastodon, Pleroma, Akkoma and
 * Wired: `GET /api/v1/accounts/verify_credentials`, read with its `source`
 * block (./accountRead's `verifyCredentials` is the same call without it),
 * and `PATCH /api/v1/accounts/update_credentials` as multipart form data,
 * which carries only what changed.
 */

import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import { type Account, AccountSchema } from '../schemas/account';
import {
  type CredentialAccount,
  CredentialAccountSchema,
  type SourceField,
} from '../schemas/credentialAccount';
import { type ApiSession, sessionRequestData } from '../session';

/** What an update changes; a key left out stays as it is on the server. */
export type ProfileChanges = {
  readonly displayName?: string;
  readonly note?: string;
  readonly locked?: boolean;
  readonly bot?: boolean;
  readonly discoverable?: boolean;
  readonly avatar?: File;
  readonly header?: File;
  /** Every row the profile should have; none clears them. */
  readonly fields?: readonly SourceField[];
};

/** The one row that tells a server to clear the fields: both halves blank. */
const NO_FIELDS: readonly SourceField[] = [{ name: '', value: '' }];

/** The signed-in account of {@link session} with the plain text behind it. */
export async function getOwnProfile(
  session: ApiSession,
  signal?: AbortSignal,
): Promise<Result<CredentialAccount, ApiError>> {
  return sessionRequestData(session, {
    path: '/api/v1/accounts/verify_credentials',
    schema: CredentialAccountSchema,
    signal,
  });
}

/** Append `fields_attributes[i][name|value]` for every row of {@link fields}. */
function appendFields(form: FormData, fields: readonly SourceField[]): void {
  for (const [index, field] of (fields.length === 0 ? NO_FIELDS : fields).entries()) {
    form.append(`fields_attributes[${String(index)}][name]`, field.name);
    form.append(`fields_attributes[${String(index)}][value]`, field.value);
  }
}

/** The multipart body of {@link changes}: one part per key that is set. */
function profileForm(changes: ProfileChanges): FormData {
  const form = new FormData();
  const parts: readonly (readonly [string, string | boolean | File | undefined])[] = [
    ['display_name', changes.displayName],
    ['note', changes.note],
    ['locked', changes.locked],
    ['bot', changes.bot],
    ['discoverable', changes.discoverable],
    ['avatar', changes.avatar],
    ['header', changes.header],
  ];
  for (const [name, value] of parts) {
    if (value !== undefined) {
      form.append(name, value instanceof File ? value : String(value));
    }
  }
  if (changes.fields !== undefined) {
    appendFields(form, changes.fields);
  }
  return form;
}

/** Changes the profile of {@link session}'s account and answers it as it now is. */
export async function updateCredentials(
  session: ApiSession,
  changes: ProfileChanges,
): Promise<Result<Account, ApiError>> {
  return sessionRequestData(session, {
    path: '/api/v1/accounts/update_credentials',
    method: 'PATCH',
    form: profileForm(changes),
    schema: AccountSchema,
  });
}
