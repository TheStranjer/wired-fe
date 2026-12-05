/**
 * The follow list endpoints: `GET /api/v1/accounts/<id>/followers` and
 * `.../following`, each a newest-first page of accounts. The `max_id` of their
 * `Link` header is an internal follow id, not an account id, so a further page
 * is only ever asked for with that cursor. A server whose owner hides the list
 * may answer 403 (Pleroma's `hide_followers` / `hide_follows`, some Mastodon
 * servers), which reads as `hidden` rather than as an error.
 */
import * as v from 'valibot';

import { type Result, ok } from '../../lib/result';
import type { ApiError } from '../errors';
import { type Page, type PageRequest, pageQuery } from '../page';
import { type Account, AccountSchema } from '../schemas/account';
import { type ApiSession, sessionRequestPage } from '../session';

/** The list body: an array of accounts. */
const AccountListSchema: v.GenericSchema<unknown, readonly Account[]> = v.array(AccountSchema);

/** One page of a follow list, or `hidden` when the instance refuses to show it. */
export type AccountList = Page<Account> | 'hidden';

/** The page of a list and the signal that can cancel it, both optional. */
type PageArgs = [page?: PageRequest | undefined, signal?: AbortSignal];

/** One page of the list at {@link path}, with a 403 read as `hidden`. */
async function accountList(
  session: ApiSession,
  path: string,
  ...[page, signal]: PageArgs
): Promise<Result<AccountList, ApiError>> {
  const answer = await sessionRequestPage(session, {
    path,
    query: pageQuery(page),
    schema: AccountListSchema,
    signal,
  });
  const refused = !answer.ok && answer.error.kind === 'http' && answer.error.status === 403;
  return refused ? ok('hidden') : answer;
}

/** One page of the accounts that follow account {@link id}, newest first. */
export async function accountFollowers(
  session: ApiSession,
  id: string,
  ...args: PageArgs
): Promise<Result<AccountList, ApiError>> {
  return accountList(session, `/api/v1/accounts/${encodeURIComponent(id)}/followers`, ...args);
}

/** One page of the accounts that account {@link id} follows, newest first. */
export async function accountFollowing(
  session: ApiSession,
  id: string,
  ...args: PageArgs
): Promise<Result<AccountList, ApiError>> {
  return accountList(session, `/api/v1/accounts/${encodeURIComponent(id)}/following`, ...args);
}
