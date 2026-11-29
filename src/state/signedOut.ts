/**
 * Signing out and the feeds (WFE-243, decision 14): an account that leaves the
 * account list takes its sources out of every saved feed, so no feed keeps
 * reading as someone who is gone. Feeds left empty stay. It also stops being
 * the account any feed, or the settings, post as (WFE-281).
 */

import { dropAccount } from './feeds';
import type { MatrixAccountState } from './matrixSync';
import { mergedSettings } from './mergedSettings';
import type { Settings } from './settings';
import type { StoredAccount } from '../accounts/accountStore';

/** The two parts of the app state this step reads and writes. */
type SignedOutSlice = {
  readonly accounts: readonly StoredAccount[];
  readonly settings: Settings;
  readonly matrix: ReadonlyMap<string, MatrixAccountState>;
};

/** The Matrix rooms of the accounts that are still signed in; the same map when none left. */
function withoutGone(
  matrix: ReadonlyMap<string, MatrixAccountState>,
  gone: readonly StoredAccount[],
): ReadonlyMap<string, MatrixAccountState> {
  if (!gone.some((account) => matrix.has(account.key))) {
    return matrix;
  }
  const kept = new Map(matrix);
  for (const account of gone) {
    kept.delete(account.key);
  }
  return kept;
}

/**
 * {@link after} with the sources of every account {@link before} had and
 * {@link after} lost taken out of the feeds, and out of the posting defaults
 * naming them; the same state when none left.
 */
export function dropSignedOut<S extends SignedOutSlice>(before: S, after: S): S {
  const gone = before.accounts.filter(
    (account) => !after.accounts.some((kept) => kept.key === account.key),
  );
  if (gone.length === 0) {
    return after;
  }
  const feeds = gone.reduce(
    (rest, account) => dropAccount(rest, account.key),
    after.settings.feeds,
  );
  const postAs = gone.some((account) => account.key === after.settings.postAs)
    ? null
    : after.settings.postAs;
  return {
    ...after,
    matrix: withoutGone(after.matrix, gone),
    settings: mergedSettings(after.settings, { feeds, postAs }),
  };
}
