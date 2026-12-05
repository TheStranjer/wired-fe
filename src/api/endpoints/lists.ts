/**
 * The list endpoints Mastodon, Wired, Pleroma and Akkoma serve: the lists of
 * the session's account, their members and their timelines under
 * `/api/v1/lists` and `/api/v1/timelines/list/<id>`, plus the lists that hold
 * one account (`/api/v1/accounts/<id>/lists`). Adding a member the reader does
 * not follow is refused with a 422 whose message is passed on.
 */
import * as v from 'valibot';

import { type Result, ok } from '../../lib/result';
import type { ApiError } from '../errors';
import { type Page, type PageRequest, pageQuery } from '../page';
import type { PageCursor } from '../pagination';
import { NothingSchema } from '../response';
import { type Account, AccountSchema } from '../schemas/account';
import { type List, ListSchema, ListsSchema, type RepliesPolicy } from '../schemas/list';
import { type Status, StatusListSchema } from '../schemas/status';
import { type ApiSession, sessionRequestData, sessionRequestPage } from '../session';

/** What a list is made or changed with. */
export type ListFields = {
  readonly title: string;
  /** Left to the server when omitted. */
  readonly replies_policy?: RepliesPolicy;
};

/** A members body: an array of accounts. */
const MembersSchema: v.GenericSchema<unknown, readonly Account[]> = v.array(AccountSchema);

/** The path of the list {@link id}, percent-encoded. */
function listPath(id: string): string {
  return `/api/v1/lists/${encodeURIComponent(id)}`;
}

/** Every list of the session's account. */
export async function getLists(
  session: ApiSession,
  signal?: AbortSignal,
): Promise<Result<readonly List[], ApiError>> {
  return sessionRequestData(session, { path: '/api/v1/lists', schema: ListsSchema, signal });
}

/** Makes a list and answers it. */
export async function createList(
  session: ApiSession,
  fields: ListFields,
): Promise<Result<List, ApiError>> {
  return sessionRequestData(session, {
    path: '/api/v1/lists',
    method: 'POST',
    json: fields,
    schema: ListSchema,
  });
}

/** Changes the list {@link id} and answers it. */
export async function updateList(
  session: ApiSession,
  id: string,
  fields: ListFields,
): Promise<Result<List, ApiError>> {
  return sessionRequestData(session, {
    path: listPath(id),
    method: 'PUT',
    json: fields,
    schema: ListSchema,
  });
}

/** Deletes the list {@link id}. */
export async function deleteList(session: ApiSession, id: string): Promise<Result<null, ApiError>> {
  return sessionRequestData(session, {
    path: listPath(id),
    method: 'DELETE',
    schema: NothingSchema,
  });
}

/**
 * Every member of the list {@link id}. `limit=0` asks Mastodon for all of them
 * at once; a server that pages anyway is followed along its `Link` header
 * until a page brings nothing or no further page is named.
 */
export async function listMembers(
  session: ApiSession,
  id: string,
  signal?: AbortSignal,
): Promise<Result<readonly Account[], ApiError>> {
  const members: Account[] = [];
  let cursor: PageCursor | null = { limit: '0' };
  while (cursor !== null) {
    const page: Result<Page<Account>, ApiError> = await sessionRequestPage(session, {
      path: `${listPath(id)}/accounts`,
      query: cursor,
      schema: MembersSchema,
      signal,
    });
    if (!page.ok) {
      return page;
    }
    members.push(...page.value.items);
    cursor = page.value.items.length === 0 ? null : page.value.links.next;
  }
  return ok(members);
}

/** Adds or removes the accounts {@link accountIds} of the list {@link id}. */
async function changeMembers(
  session: ApiSession,
  id: string,
  ...[method, accountIds]: [method: 'POST' | 'DELETE', accountIds: readonly string[]]
): Promise<Result<null, ApiError>> {
  return sessionRequestData(session, {
    path: `${listPath(id)}/accounts`,
    method,
    json: { account_ids: accountIds },
    schema: NothingSchema,
  });
}

/** Adds accounts to the list {@link id}; the reader must follow them (422 otherwise). */
export async function addListMembers(
  session: ApiSession,
  id: string,
  accountIds: readonly string[],
): Promise<Result<null, ApiError>> {
  return changeMembers(session, id, 'POST', accountIds);
}

/** Removes accounts from the list {@link id}. */
export async function removeListMembers(
  session: ApiSession,
  id: string,
  accountIds: readonly string[],
): Promise<Result<null, ApiError>> {
  return changeMembers(session, id, 'DELETE', accountIds);
}

/** The reader's lists that contain the account {@link accountId}. */
export async function accountLists(
  session: ApiSession,
  accountId: string,
  signal?: AbortSignal,
): Promise<Result<readonly List[], ApiError>> {
  return sessionRequestData(session, {
    path: `/api/v1/accounts/${encodeURIComponent(accountId)}/lists`,
    schema: ListsSchema,
    signal,
  });
}

/** One page of the timeline of the list {@link id}, paged like home. */
export async function listTimeline(
  session: ApiSession,
  id: string,
  ...[page, signal]: [page?: PageRequest, signal?: AbortSignal]
): Promise<Result<Page<Status>, ApiError>> {
  return sessionRequestPage(session, {
    path: `/api/v1/timelines/list/${encodeURIComponent(id)}`,
    query: pageQuery(page),
    schema: StatusListSchema,
    signal,
  });
}
