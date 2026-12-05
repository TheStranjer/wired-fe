/**
 * The pure half of the report dialog (decision 24): what the boxes start as,
 * the rows the posts make, the remote domain, and the report a draft sends.
 */

import type { NewReport } from '../../api/endpoints/reports';
import type { ReportPost, ReportRequest } from '../../state/report';
import type { CheckOption, ReportDraft } from '../../ui/reportTypes';
import { plainText } from '../../views/quoteView';

/** The most characters of a post's words its row shows. */
const EXCERPT_LIMIT = 80;

/** The boxes as the dialog opens: the reported post ticked, nothing forwarded. */
export function initialDraft(request: ReportRequest): ReportDraft {
  return {
    posts: new Set(request.posts.filter((post) => post.checked).map((post) => post.status.uri)),
    comment: request.comment,
    forward: false,
    category: 'other',
    ruleIds: new Set<string>(),
  };
}

/** One row per post: its warning or words, cut short; {@link empty} for a post with none. */
export function postOptions(posts: readonly ReportPost[], empty: string): readonly CheckOption[] {
  return posts.map(({ status }) => {
    const words = status.spoiler_text === '' ? plainText(status.content) : status.spoiler_text;
    const cut = words.length > EXCERPT_LIMIT ? `${words.slice(0, EXCERPT_LIMIT)}…` : words;
    return { value: status.uri, label: cut === '' ? empty : cut };
  });
}

/** The domain of an account on another server than {@link origin}, else null. */
export function remoteDomain(acct: string, origin: string): string | null {
  const domain = acct.split('@')[1];
  return domain === undefined || domain.toLowerCase() === new URL(origin).hostname ? null : domain;
}

/** What a draft is sent with, besides itself. */
export type ReportFacts = {
  readonly accountId: string;
  readonly remote: boolean;
  readonly hasRules: boolean;
  readonly statusIds: readonly string[];
};

/** The report {@link draft} makes: categories only with rules, forward only for a remote account. */
export function reportOf(draft: ReportDraft, facts: ReportFacts): NewReport {
  const { accountId, remote, hasRules, statusIds } = facts;
  const comment = draft.comment.trim();
  const violation = hasRules && draft.category === 'violation';
  return {
    accountId,
    statusIds: statusIds.length === 0 ? undefined : statusIds,
    comment: comment === '' ? undefined : comment,
    forward: remote ? draft.forward : undefined,
    category: hasRules ? draft.category : undefined,
    ruleIds: violation ? [...draft.ruleIds] : undefined,
  };
}
