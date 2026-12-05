/**
 * Where a scrollback's entries are on screen (decision 22). An entry is any
 * element inside the scroller carrying `data-entry-id`; both questions are
 * answered from element rectangles, and a test may answer them itself.
 */

import { compareIds } from '../lib/compareIds';

/** What a scrollback can be asked about its entries. */
export type EntryView = {
  /** The ids of the entries fully visible, top to bottom. */
  readonly visibleEntries: (scroller: HTMLElement) => readonly string[];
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

/** The entry id of an element that matched the attribute selector, so there is one. */
function idOf(entry: HTMLElement): string {
  return String(entry.getAttribute('data-entry-id'));
}

/** The element of entry `id`, else of the newest entry older than it. */
function entryAt(scroller: HTMLElement, id: string): HTMLElement | undefined {
  const entries = entriesOf(scroller);
  return (
    entries.find((entry) => idOf(entry) === id) ??
    entries.findLast((entry) => compareIds(idOf(entry), id) < 0)
  );
}

/** {@link EntryView} as the DOM lays the entries out. */
export const DOM_ENTRY_VIEW: EntryView = {
  visibleEntries: (scroller) => {
    const view = scroller.getBoundingClientRect();
    const seen = entriesOf(scroller).filter((entry) => {
      const rect = entry.getBoundingClientRect();
      return rect.top >= view.top - SLACK && rect.bottom <= view.bottom + SLACK;
    });
    return seen.map(idOf);
  },
  offsetFromBottom: (scroller, id) => {
    const found = entryAt(scroller, id);
    return found === undefined
      ? 0
      : found.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom;
  },
};
