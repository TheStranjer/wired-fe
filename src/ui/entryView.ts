/**
 * Where a scrollback's entries are on screen (decision 22). An entry is any
 * element inside the scroller carrying `data-entry-id`; both questions are
 * answered from element rectangles, and a test may answer them itself.
 */

import { compareIds } from '../lib/compareIds';

/** What a scrollback can be asked about its entries. */
export type EntryView = {
  /** The id of the bottom-most entry fully visible, or null when none is. */
  readonly bottomEntry: (scroller: HTMLElement) => string | null;
  /**
   * How far to scroll to put entry `id` at the bottom, or, when it is not
   * marked (folded into a group), the newest older one; 0 when there is neither.
   */
  readonly offsetFromBottom: (scroller: HTMLElement, id: string) => number;
};

/** Rounding slack for fractional layout, in pixels. */
const SLACK = 1;

/** The scroller's entries, in document order. */
function entriesOf(scroller: HTMLElement): readonly HTMLElement[] {
  return [...scroller.querySelectorAll<HTMLElement>('[data-entry-id]')];
}

/** The element of entry `id`, else of the newest entry older than it. */
function entryAt(scroller: HTMLElement, id: string): HTMLElement | undefined {
  const entries = entriesOf(scroller);
  // Every entry matched the attribute selector, so there is no missing case.
  const idOf = (entry: HTMLElement): string => String(entry.getAttribute('data-entry-id'));
  return (
    entries.find((entry) => idOf(entry) === id) ??
    entries.findLast((entry) => compareIds(idOf(entry), id) < 0)
  );
}

/** {@link EntryView} as the DOM lays the entries out. */
export const DOM_ENTRY_VIEW: EntryView = {
  bottomEntry: (scroller) => {
    const view = scroller.getBoundingClientRect();
    const seen = entriesOf(scroller).findLast((entry) => {
      const rect = entry.getBoundingClientRect();
      return rect.top >= view.top - SLACK && rect.bottom <= view.bottom + SLACK;
    });
    return seen?.getAttribute('data-entry-id') ?? null;
  },
  offsetFromBottom: (scroller, id) => {
    const found = entryAt(scroller, id);
    return found === undefined
      ? 0
      : found.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom;
  },
};
