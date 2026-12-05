/**
 * One entry of `GET /api/v1/pleroma/statuses/:id/reactions` (decision 7): an
 * emoji reaction with the accounts that sent it, as Wired, Pleroma and Akkoma
 * report it. `url` is set for a custom emoji only.
 */
import * as v from 'valibot';

import { type Account, AccountSchema } from './account';
import { CountSchema } from './common';
import type { Reaction } from './reaction';

/** One emoji reaction and who sent it. */
export type ReactionAccounts = Reaction & { readonly accounts: readonly Account[] };

/** Parses one backend reaction entry with its accounts. */
export const ReactionAccountsSchema: v.GenericSchema<unknown, ReactionAccounts> = v.object({
  name: v.string(),
  count: CountSchema,
  me: v.optional(v.boolean(), false),
  url: v.optional(v.nullable(v.string()), null),
  accounts: v.optional(v.array(AccountSchema), []),
});
