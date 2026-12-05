/**
 * What the reader's filters make of one post (decision 15). The server's own
 * answer, `filtered`, wins when it holds anything; otherwise the account's v1
 * filters are matched here, and every such match is a `warn`. Pure: a status,
 * the filters, the context and the moment in, a verdict out. The markup is
 * only ever parsed into a detached document to read its words.
 */

import type { FilterContext, FilterResult, FilterV1 } from '../api/schemas/filter';
import type { Status } from '../api/schemas/status';

/** What to do with a post some filter matched. */
export type Verdict = {
  /** Drop it entirely, as if it never came. */
  readonly hide: boolean;
  /** The filters that collapse it behind a notice; empty when none does. */
  readonly titles: readonly string[];
  /** Keep its media behind the sensitive cover. */
  readonly blur: boolean;
};

/** Where a block of remote markup ends, so its words stay apart. */
const BREAKS = /<br\s*\/?>|<\/(?:p|li|blockquote|pre)>/giu;

/** What a regular expression would read as syntax. */
const SYNTAX = /[.*+?^${}()|[\]\\]/gu;

/** The words of each status already read. */
const texts = new WeakMap<Status, string>();

/** The server's filter results for a post: its own, else those of the post it boosts. */
function serverResults(status: Status): readonly FilterResult[] {
  return status.filtered ?? status.reblog?.filtered ?? [];
}

/** Whether the server says this post is not to be shown at all. */
export function isHidden(status: Status | null): boolean {
  return (
    status !== null && serverResults(status).some((one) => one.filter.filter_action === 'hide')
  );
}

/** The verdict of the server's results. */
function fromServer(results: readonly FilterResult[]): Verdict {
  const warned = results.filter((one) => one.filter.filter_action === 'warn');
  return {
    hide: results.some((one) => one.filter.filter_action === 'hide'),
    titles: [...new Set(warned.map((one) => one.filter.title))],
    blur: results.some((one) => one.filter.filter_action === 'blur'),
  };
}

/** Everything a v1 filter reads of a post: the boosted one's, for a boost. */
function textOf(status: Status): string {
  const shown = status.reblog ?? status;
  const known = texts.get(shown);
  if (known !== undefined) {
    return known;
  }
  const markup = shown.content.replace(BREAKS, '$&\n');
  const { body } = new DOMParser().parseFromString(markup, 'text/html');
  const text = [
    body.textContent,
    shown.spoiler_text,
    ...(shown.poll?.options.map((option) => option.title) ?? []),
    ...shown.media_attachments.map((media) => media.description ?? ''),
  ].join('\n');
  texts.set(shown, text);
  return text;
}

/** The test one filter runs: case-insensitive, bounded by non-word characters when `whole_word`. */
function patternOf(filter: FilterV1): RegExp {
  const phrase = filter.phrase.replace(SYNTAX, '\\$&');
  const source = filter.whole_word ? `(?<![\\p{L}\\p{N}_])${phrase}(?![\\p{L}\\p{N}_])` : phrase;
  return new RegExp(source, 'iu');
}

/** Whether a filter is in force here and now. */
function applies(filter: FilterV1, context: FilterContext, now: number): boolean {
  const expired = filter.expires_at !== null && Date.parse(filter.expires_at) <= now;
  return !expired && filter.phrase !== '' && filter.context.includes(context);
}

/** Where and when a post is looked at. */
type Looking = {
  /** The window's context; null where v1 filters have none. */
  readonly context: FilterContext | null;
  readonly now: number;
};

/** The verdict of the v1 filters matched here; null when none matches. */
function fromV1(status: Status, filters: readonly FilterV1[], looking: Looking): Verdict | null {
  const { context, now } = looking;
  if (context === null) {
    return null;
  }
  const live = filters.filter((filter) => applies(filter, context, now));
  const matched = live.filter((filter) => patternOf(filter).test(textOf(status)));
  const titles = [...new Set(matched.map((filter) => filter.phrase))];
  return titles.length === 0 ? null : { hide: false, titles, blur: false };
}

/** The effective filter verdict on a post; null when nothing matched it. */
export function verdictOf(
  status: Status,
  filters: readonly FilterV1[],
  looking: Looking,
): Verdict | null {
  const results = serverResults(status);
  return results.length > 0 ? fromServer(results) : fromV1(status, filters, looking);
}
