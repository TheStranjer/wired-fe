/**
 * `PUT` and `GET /_matrix/client/v3/user/{userId}/account_data/{type}`
 * (client-server API `account-data.yaml`): the account's own global account
 * data, such as `m.direct`.
 */
import * as v from 'valibot';

import { joinPath } from './path';
import { type MatrixSession, matrixRequest } from './request';
import { AckSchema } from './shared';
import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';

/** Which account data: the owner's user id and the event type. */
export type AccountDataKey = { readonly userId: string; readonly type: string };

/** Account data content: any JSON object. */
export type AccountData = Readonly<Record<string, unknown>>;

/** Fetches one account data event's content; one never set is the `M_NOT_FOUND` error. */
export async function getAccountData(
  session: MatrixSession,
  key: AccountDataKey,
  signal?: AbortSignal,
): Promise<Result<AccountData, ApiError>> {
  return await matrixRequest(session, {
    method: 'GET',
    path: joinPath('v3', 'user', key.userId, 'account_data', key.type),
    schema: v.record(v.string(), v.unknown()),
    signal,
  });
}

/** Replaces one account data event's content. */
export async function setAccountData(
  session: MatrixSession,
  update: AccountDataKey & { readonly content: AccountData },
  signal?: AbortSignal,
): Promise<Result<undefined, ApiError>> {
  return await matrixRequest(session, {
    method: 'PUT',
    path: joinPath('v3', 'user', update.userId, 'account_data', update.type),
    body: update.content,
    schema: AckSchema,
    signal,
  });
}
