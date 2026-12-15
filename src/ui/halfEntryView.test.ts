import { describe, expect, it, vi } from 'vitest';

import { DOM_ENTRY_VIEW } from './entryView';
import { HALF_ENTRY_VIEW } from './halfEntryView';

/** Give `element` the vertical extent a layout would. */
function laidOut(element: HTMLElement, top: number, height: number): HTMLElement {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top, 10, height));
  return element;
}

/** A scroller showing 100 to 200 of one entry `id` at `top`, `height` tall. */
function scrollerWith(id: string, top: number, height: number): HTMLElement {
  const scroller = laidOut(document.createElement('div'), 100, 100);
  const entry = document.createElement('div');
  entry.setAttribute('data-entry-id', id);
  scroller.append(laidOut(entry, top, height));
  return scroller;
}

describe('the half-visible entry view', () => {
  it.each([
    { where: 'fully inside', top: 120, height: 50, seen: ['7'] },
    { where: '60% inside at the top', top: 60, height: 100, seen: ['7'] },
    { where: 'exactly half inside', top: 150, height: 100, seen: ['7'] },
    { where: '40% inside at the bottom', top: 160, height: 100, seen: [] },
    { where: 'of no height', top: 150, height: 0, seen: [] },
  ])('judges an entry $where', ({ top, height, seen }) => {
    expect(HALF_ENTRY_VIEW.visibleEntries(scrollerWith('7', top, height))).toStrictEqual(seen);
  });

  it('measures the way to an entry as the fully-visible view does', () => {
    const offset = vi.spyOn(DOM_ENTRY_VIEW, 'offsetFromBottom');
    const scroller = scrollerWith('7', 120, 50);

    expect(HALF_ENTRY_VIEW.offsetFromBottom(scroller, '7')).toBe(-30);

    expect(offset).toHaveBeenCalledExactlyOnceWith(scroller, '7');
  });
});
