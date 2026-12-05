/**
 * Who engaged with a post (WFE-458): `GET /api/v1/statuses/<id>/favourited_by`
 * and `.../reblogged_by`, newest-first pages of accounts whose further pages
 * are asked for with the `Link` header's cursor, and the Pleroma dialect's
 * `GET /api/v1/pleroma/statuses/<id>/reactions`, which is not paged. Whether
 * an instance serves reactions at all is the `emojiReactions` capability, which
 * the caller above this layer checks.
 */
import * as v from 'valibot';

import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import { type Page, type PageRequest, pageQuery } from '../page';
import { type Account, AccountSchema } from '../schemas/account';
import { type ReactionAccounts, ReactionAccountsSchema } from '../schemas/reactionAccounts';
import { type ApiSession, sessionRequestData, sessionRequestPage } from '../session';

/** The list body: an array of accounts. */
const AccountListSchema: v.GenericSchema<unknown, readonly Account[]> = v.array(AccountSchema);

/** The page of a list and the signal that can cancel it, both optional. */
type PageArgs = [page?: PageRequest | undefined, signal?: AbortSignal];

/** One page of the accounts at {@link path}. */
async function accountPage(
  session: ApiSession,
  path: string,
  ...[page, signal]: PageArgs
): Promise<Result<Page<Account>, ApiError>> {
  return sessionRequestPage(session, {
    path,
    query: pageQuery(page),
    schema: AccountListSchema,
    signal,
  });
}

/** One page of the accounts that favourited status {@link id}, newest first. */
export async function favouritedBy(
  session: ApiSession,
  id: string,
  ...args: PageArgs
): Promise<Result<Page<Account>, ApiError>> {
  return accountPage(session, `/api/v1/statuses/${encodeURIComponent(id)}/favourited_by`, ...args);
}

/** One page of the accounts that boosted status {@link id}, newest first. */
export async function rebloggedBy(
  session: ApiSession,
  id: string,
  ...args: PageArgs
): Promise<Result<Page<Account>, ApiError>> {
  return accountPage(session, `/api/v1/statuses/${encodeURIComponent(id)}/reblogged_by`, ...args);
}

/** Every emoji reaction on status {@link id}, each with the accounts that sent it. */
export async function statusReactions(
  session: ApiSession,
  id: string,
  signal?: AbortSignal,
): Promise<Result<readonly ReactionAccounts[], ApiError>> {
  return sessionRequestData(session, {
    path: `/api/v1/pleroma/statuses/${encodeURIComponent(id)}/reactions`,
    schema: v.array(ReactionAccountsSchema),
    signal,
  });
}
