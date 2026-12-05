/**
 * Where a scrollback's entries are on screen (decision 22). An entry is any
 * element inside the scroller carrying `data-entry-id`; both questions are
 * answered from element rectangles, and a test may answer them itself.
 */

/** What a scrollback can be asked about its entries. */
export type EntryView = {
  /** The id of the bottom-most entry fully visible, or null when none is. */
  readonly bottomEntry: (scroller: HTMLElement) => string | null;
  /** How far to scroll to put entry `id` at the bottom; 0 when it is not there. */
  readonly offsetFromBottom: (scroller: HTMLElement, id: string) => number;
};

/** Rounding slack for fractional layout, in pixels. */
const SLACK = 1;

/** The scroller's entries, in document order. */
function entriesOf(scroller: HTMLElement): readonly HTMLElement[] {
  return [...scroller.querySelectorAll<HTMLElement>('[data-entry-id]')];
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
    const found = entriesOf(scroller).find((entry) => entry.getAttribute('data-entry-id') === id);
    return found === undefined
      ? 0
      : found.getBoundingClientRect().bottom - scroller.getBoundingClientRect().bottom;
  },
};
