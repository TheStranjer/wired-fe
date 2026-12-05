/**
 * The follow request endpoints of a locked account: one page of the accounts
 * waiting (`GET /api/v1/follow_requests`, paged by the `Link` header) and the
 * answer to one of them (`POST .../<account id>/authorize` or `/reject`).
 * Wired, Mastodon, Pleroma and Akkoma all serve these; the shared schemas
 * normalize their shapes (decision 7).
 */
import * as v from 'valibot';

import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import { type Page, type PageRequest, pageQuery } from '../page';
import { type Account, AccountSchema } from '../schemas/account';
import { type Relationship, RelationshipSchema } from '../schemas/relationship';
import { type ApiSession, sessionRequestData, sessionRequestPage } from '../session';

/** The list body: the accounts asking to follow. */
const AccountListSchema: v.GenericSchema<unknown, readonly Account[]> = v.array(AccountSchema);

/** What can be done with a request, as the URL names it. */
export type RequestAnswer = 'authorize' | 'reject';

/** One page of the accounts asking to follow {@link session}'s account. */
export async function listFollowRequests(
  session: ApiSession,
  page?: PageRequest,
  signal?: AbortSignal,
): Promise<Result<Page<Account>, ApiError>> {
  return sessionRequestPage(session, {
    path: '/api/v1/follow_requests',
    query: pageQuery(page),
    schema: AccountListSchema,
    signal,
  });
}

/** Authorizes or rejects the request of account {@link id}; answers the relationship. */
export async function answerFollowRequest(
  session: ApiSession,
  id: string,
  action: RequestAnswer,
): Promise<Result<Relationship, ApiError>> {
  return sessionRequestData(session, {
    path: `/api/v1/follow_requests/${encodeURIComponent(id)}/${action}`,
    method: 'POST',
    schema: RelationshipSchema,
  });
}
