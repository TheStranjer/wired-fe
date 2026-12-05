/**
 * The report dialog's question (decision 27): who is reported, by which
 * account, which posts are offered and what the comment starts as. `/report`,
 * its hotkey and the menu rows all end in the one `report` action; nothing is
 * sent until the dialog says so. Not persisted: a dialog never outlives its page.
 */

import type { AppState } from './appState';
import { statusOfLine } from './bufferSelection';
import { accountByKey, activeBuffer, sessionFor, windowAccountKey } from './selectors';
import type { Account } from '../api/schemas/account';
import type { Status } from '../api/schemas/status';
import { activeWindow } from '../windows/model';

/** The most posts offered besides the reported one. */
const MAX_OTHER_POSTS = 20;

/** One post offered for the report. */
export type ReportPost = {
  readonly status: Status;
  /** The instance the status id belongs to. */
  readonly origin: string;
  /** Whether the dialog opens with it ticked. */
  readonly checked: boolean;
};

/** Everything the dialog is opened with. */
export type ReportRequest = {
  /** The window the success line is printed into. */
  readonly windowId: string;
  /** The account that reports. */
  readonly accountKey: string | null;
  /** The reported account, as the reporting account's instance knows it. */
  readonly account: Account;
  readonly posts: readonly ReportPost[];
  readonly comment: string;
};

/** The action that opens (a request) or closes (null) the report dialog. */
export type ReportAction = { readonly type: 'report'; readonly request: ReportRequest | null };

/** The part of the app state the report dialog owns. */
export type ReportSlice = { readonly report: ReportRequest | null };

/** {@link state} after {@link action}; the same state when nothing changes. */
export function reportReducer<S extends ReportSlice>(state: S, action: ReportAction): S {
  return state.report === action.request ? state : { ...state, report: action.request };
}

/** The posts of the active window's scrollback, newest first, with their instance. */
function bufferedPosts(state: AppState): readonly Omit<ReportPost, 'checked'>[] {
  const key = windowAccountKey(state, activeWindow(state.windows).id);
  const fallback = sessionFor(state, key)?.origin ?? '';
  return activeBuffer(state)
    .lines.flatMap((line) => {
      const status = statusOfLine(line);
      // Only post and notification lines were fetched by an account.
      if (!('accountKey' in line) || status === null) {
        return [];
      }
      const origin = accountByKey(state, line.accountKey)?.origin ?? fallback;
      return [{ status: status.reblog ?? status, origin }];
    })
    .toReversed();
}

/**
 * The posts a report of the account at {@link authorUrl} offers: the reported
 * one first and ticked, then up to {@link MAX_OTHER_POSTS} of the author's
 * other posts the active window already holds. Nothing is fetched.
 */
export function reportPosts(
  state: AppState,
  authorUrl: string,
  reported: Omit<ReportPost, 'checked'> | null,
): readonly ReportPost[] {
  const seen = new Set(reported === null ? [] : [reported.status.uri]);
  const others: ReportPost[] = [];
  for (const post of bufferedPosts(state)) {
    const { account, uri } = post.status;
    if (account.url === authorUrl && !seen.has(uri)) {
      seen.add(uri);
      others.push({ ...post, checked: false });
    }
  }
  const first = reported === null ? [] : [{ ...reported, checked: true }];
  return [...first, ...others.slice(0, MAX_OTHER_POSTS)];
}
