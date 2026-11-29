/**
 * The id of the account's uploaded sync filter. The filter is uploaded once
 * per account and the id is kept in a session store (`createSessionStore` of
 * `src/storage`, handed in by the caller because the `api` layer may not import
 * `storage`), so a reload does not upload again. A stored id the homeserver no
 * longer knows (`M_NOT_FOUND`, 404) is uploaded again.
 */
import * as v from 'valibot';

import { type MatrixUserSession, WIRED_SYNC_FILTER, getFilter, uploadFilter } from './filter';
import { type Result, err, ok } from '../../lib/result';
import type { ApiError } from '../errors';

/** The part of a `Store` (`src/storage`) the filter id needs. */
export type FilterIdStore = {
  readonly get: <T>(key: string, schema: v.GenericSchema<unknown, T>) => T | undefined;
  readonly set: (key: string, value: unknown) => boolean;
};

/** The store key of an account's filter id. */
function keyOf(session: MatrixUserSession): string {
  return `filter:${session.userId}`;
}

/** Uploads {@link WIRED_SYNC_FILTER} and remembers the id it gets. */
async function upload(
  session: MatrixUserSession,
  store: FilterIdStore,
  signal: AbortSignal | undefined,
): Promise<Result<string, ApiError>> {
  const uploaded = await uploadFilter(session, WIRED_SYNC_FILTER, signal);
  if (uploaded.ok) {
    store.set(keyOf(session), uploaded.value);
  }
  return uploaded;
}

/**
 * The id of the sync filter for {@link session}'s account: the stored one
 * while the homeserver still knows it, else a fresh upload of
 * {@link WIRED_SYNC_FILTER}.
 */
export async function filterIdFor(
  session: MatrixUserSession,
  store: FilterIdStore,
  signal?: AbortSignal,
): Promise<Result<string, ApiError>> {
  const stored = store.get(keyOf(session), v.string());
  if (stored === undefined) {
    return await upload(session, store, signal);
  }
  const known = await getFilter(session, stored, signal);
  if (known.ok) {
    return ok(stored);
  }
  const missing = known.error.kind === 'matrix' && known.error.error.type === 'not-found';
  return missing ? await upload(session, store, signal) : err(known.error);
}
