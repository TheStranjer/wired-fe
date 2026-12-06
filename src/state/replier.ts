/**
 * Who is answering a post and how the answer names the people it answers
 * (WFE-477): the reader's own acct, and whether the respondents' handles go in
 * the text. They go in the text when the setting `replyMentionsInBody` is on,
 * and also where the account's server has no explicit addressing (Mastodon),
 * so the people answered are still notified. Pure.
 */

import type { AppState } from './appState';
import { accountByKey, sessionHasFeature } from './selectors';

/** The account that answers, as {@link replyDraft} needs to know it. */
export type Replier = {
  /** The replier's own acct, left out of the recipients. */
  readonly ownAcct: string;
  /** Whether the respondents' handles are written into the text rather than listed. */
  readonly inBody: boolean;
};

/** The {@link Replier} of the account {@link accountKey} under {@link state}'s settings. */
export function replierFor(state: AppState, accountKey: string | null): Replier {
  return {
    ownAcct: accountByKey(state, accountKey)?.handle ?? '',
    inBody:
      state.settings.replyMentionsInBody ||
      !sessionHasFeature(state, accountKey, 'explicitAddressing'),
  };
}
