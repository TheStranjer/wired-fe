/**
 * Changing the reader's filters (WFE-457, decision 15): every successful change
 * is followed by a fresh list, which replaces the account's entry in the filter
 * cache, so the filters window and every open window follow at once.
 */

import type { AppAction } from './reducer';
import type { SessionCall, WithToken } from './refreshSession';
import { listFilters } from '../api/endpoints/filters';
import { type ApiError, describeApiError } from '../api/errors';
import type { FilterV1 } from '../api/schemas/filter';
import { t } from '../i18n/translate';
import { type Result, ok } from '../lib/result';

/** Whose filters, how to sign a request as them, and where the list goes. */
export type FilterTarget = {
  readonly accountKey: string;
  readonly withToken: WithToken;
  readonly dispatch: (action: AppAction) => void;
};

/** Reads the account's filters and puts them in the cache. */
export async function reloadFilters(
  target: FilterTarget,
): Promise<Result<readonly FilterV1[], ApiError>> {
  const answer = await target.withToken(async (session) => await listFilters(session));
  if (answer.ok) {
    const { accountKey } = target;
    target.dispatch({ type: 'filters', accountKey, filters: answer.value });
  }
  return answer;
}

/**
 * Runs the change {@link call} and, when it went through, reloads the list.
 * A failure is the change's own. A success answers why the reload failed, or
 * null when the cache is up to date.
 */
export async function changeFilters(
  target: FilterTarget,
  call: SessionCall<unknown>,
): Promise<Result<ApiError | null, ApiError>> {
  const changed = await target.withToken(call);
  if (!changed.ok) {
    return changed;
  }
  const list = await reloadFilters(target);
  return ok(list.ok ? null : list.error);
}

/** The warning that a change was saved but the list is out of date. */
export function staleNotice(error: ApiError): string {
  return t('state.filters_stale', { error: describeApiError(error) });
}
