/**
 * What a follows window holds (decision 13, WFE-460): the accounts of one
 * follow list, as its pages bring them, and who hides it when somebody does.
 * Types only, so the buffer can name them without importing its reducer.
 */

import type { Account } from '../api/schemas/account';

/** One fetched page of a follow list. */
export type FollowPage = {
  /** The page's accounts, newest first, as the instance sent them. */
  readonly accounts: readonly Account[];
  /** The full handle (no leading `@`) of the account that hides the list; null when it is shown. */
  readonly hiddenHandle: string | null;
};

/** The pages a window has taken so far; its accounts run oldest first, like scrollback lines. */
export type FollowData = FollowPage;
