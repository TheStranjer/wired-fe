/**
 * `verify_credentials` as its owner edits it: the {@link Account} plus its
 * `source` block, which holds the bio and fields as typed. The account's own
 * `note` and `fields` are rendered HTML and are never edited. Mastodon says
 * `source.discoverable`, the Pleroma dialect `source.pleroma.discoverable`;
 * a server that says neither leaves the account's own `discoverable`.
 */

import * as v from 'valibot';

import { type Account, AccountSchema } from './account';
import { readKey } from './pollLimits';

/** One profile metadata row as its owner typed it. */
export type SourceField = { readonly name: string; readonly value: string };

/** The editable, plain-text side of a profile. */
type ProfileSource = {
  readonly note: string;
  readonly fields: readonly SourceField[];
  /** Null when the server reports no discoverability at all. */
  readonly discoverable: boolean | null;
};

/** The signed-in account and the plain text behind it. */
export type CredentialAccount = { readonly account: Account; readonly source: ProfileSource };

/** The `source` block as far as the editor reads it. */
const SourceSchema = v.object({
  note: v.nullish(v.string(), ''),
  fields: v.nullish(v.array(v.object({ name: v.string(), value: v.string() })), []),
  discoverable: v.nullish(v.boolean(), null),
  pleroma: v.nullish(v.object({ discoverable: v.nullish(v.boolean(), null) }), null),
});

/** Parses any backend's `verify_credentials` into a {@link CredentialAccount}. */
export const CredentialAccountSchema: v.GenericSchema<unknown, CredentialAccount> = v.pipe(
  v.unknown(),
  v.transform((body) => ({ account: body, source: readKey(body, 'source') })),
  v.object({ account: AccountSchema, source: SourceSchema }),
  v.transform(({ account, source }) => ({
    account,
    source: {
      note: source.note,
      fields: source.fields,
      discoverable: source.discoverable ?? source.pleroma?.discoverable ?? account.discoverable,
    },
  })),
);
