/**
 * The paging of a catch-up (decision 21): fetch the newest page, then page down
 * with `max_id` until a page reaches what the window already shows or is empty,
 * five pages at most. Which list it reads, and where to stop, are the caller's.
 * No React.
 */

import type { ApiError } from '../api/errors';
import type { Page, PageRequest } from '../api/page';
import { t } from '../i18n/translate';
import { type Result, ok } from '../lib/result';
import { type PrintAction, printAction } from '../state/appState';
import type { LineData } from '../state/buffer';
import { isPinned } from '../state/bufferFooter';

/** The most pages one catch-up reads: the newest, and four below it. */
const MAX_CATCH_UP_PAGES = 5;

/** What one list is caught up with. */
export type Since<T> = {
  readonly fetch: (page: PageRequest) => Promise<Result<Page<T>, ApiError>>;
  readonly idOf: (item: T) => string;
  /** Whether the window already stands at this item; null reads the newest page only. */
  readonly reached: ((item: T) => boolean) | null;
  /** How many items one page asks for. */
  readonly limit: number;
};

/** What a catch-up brought, newest first; `gap` when the cap was met before the window was. */
export type Caught<T> = {
  readonly items: readonly T[];
  readonly gap: boolean;
};

/** Add what is new on {@link page} to {@link items}; the next page to ask for, or null when done. */
function take<T>(items: T[], page: Page<T>, since: Since<T>): PageRequest | null {
  const { reached, limit } = since;
  const met = reached === null ? -1 : page.items.findIndex((item) => reached(item));
  items.push(...(met < 0 ? page.items : page.items.slice(0, met)));
  const last = page.items.at(-1);
  if (met >= 0 || last === undefined || reached === null) {
    return null;
  }
  return { limit, cursor: page.links.next ?? { max_id: since.idOf(last) } };
}

/** Read down from the newest page until the window is met; the first failure ends it with nothing. */
export async function fetchSince<T>(since: Since<T>): Promise<Result<Caught<T>, ApiError>> {
  const items: T[] = [];
  let request: PageRequest = { limit: since.limit };
  for (let page = 0; page < MAX_CATCH_UP_PAGES; page += 1) {
    const answer = await since.fetch(request);
    if (!answer.ok) {
      return answer;
    }
    const next = take(items, answer.value, since);
    if (next === null) {
      return ok({ items, gap: false });
    }
    request = next;
  }
  return ok({ items, gap: true });
}

/** The id of what one line that is not a client message shows. */
function lineItemId(line: Exclude<LineData, { readonly kind: 'system' }>): string {
  switch (line.kind) {
    case 'post':
      return line.status.id;
    case 'notification':
      return line.notification.id;
    case 'listen':
      return line.scrobble.id;
  }
}

/**
 * The id of the newest post, notification or listen on {@link lines}, the pinned
 * footer aside; null when they hold none.
 */
export function newestId(lines: readonly LineData[]): string | null {
  const line = lines.findLast((one) => one.kind !== 'system' && !isPinned(one));
  return line === undefined || line.kind === 'system' ? null : lineItemId(line);
}

/** The line marking where posts were skipped; {@link gapAt} places it in a feed. */
export function gapAction(windowId: string, gapAt?: number): PrintAction {
  const line = printAction(windowId, 'warn', t('views.catch_up.gap'));
  return gapAt === undefined ? line : { ...line, gapAt };
}
