/**
 * Which of a scrollback's entries are at least half on screen (decisions 22
 * and 28): what the Connected impressions count as seen. The reading place
 * keeps its own fully-visible rule (./entryView).
 */

import { DOM_ENTRY_VIEW, type EntryView } from './entryView';

/** Whether at least half of `rect`'s height lies inside `view`; never for no height. */
function isHalfInside(rect: DOMRect, view: DOMRect): boolean {
  const visible = Math.min(rect.bottom, view.bottom) - Math.max(rect.top, view.top);
  return rect.height > 0 && visible >= rect.height / 2;
}

/** {@link EntryView} counting an entry as visible from half of its height. */
export const HALF_ENTRY_VIEW: EntryView = {
  visibleEntries: (scroller) => {
    const view = scroller.getBoundingClientRect();
    return [...scroller.querySelectorAll<HTMLElement>('[data-entry-id]')]
      .filter((entry) => isHalfInside(entry.getBoundingClientRect(), view))
      .map((entry) => String(entry.getAttribute('data-entry-id')));
  },
  offsetFromBottom: (scroller, id) => DOM_ENTRY_VIEW.offsetFromBottom(scroller, id),
};
