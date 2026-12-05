import { describe, expect, it, vi } from 'vitest';

import { DOM_ENTRY_VIEW } from './entryView';

/** Give `element` the vertical extent a layout would. */
function laidOut(element: HTMLElement, top: number, bottom: number): HTMLElement {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top, 10, bottom - top));
  return element;
}

/** An entry `id` between `top` and `bottom`. */
function entry(id: string, top: number, bottom: number): HTMLElement {
  const element = document.createElement('div');
  element.setAttribute('data-entry-id', id);
  return laidOut(element, top, bottom);
}

/** A scroller showing 100 to 200 of three entries. */
function scroller(): HTMLElement {
  const element = laidOut(document.createElement('div'), 100, 200);
  element.append(entry('a', 60, 110), entry('b', 110, 200.5), entry('c', 200, 260));
  return element;
}

describe('the DOM entry view', () => {
  it('reports the fully visible entries, top to bottom', () => {
    const element = scroller();
    element.prepend(entry('0', 100, 105));

    expect(DOM_ENTRY_VIEW.visibleEntries(element)).toStrictEqual(['0', 'b']);
  });

  it('reports none when no entry is fully visible', () => {
    const element = laidOut(document.createElement('div'), 100, 200);
    element.append(entry('tall', 0, 300));

    expect(DOM_ENTRY_VIEW.visibleEntries(element)).toStrictEqual([]);
  });

  it('measures how far an entry is from the bottom', () => {
    expect(DOM_ENTRY_VIEW.offsetFromBottom(scroller(), 'a')).toBe(-90);
    expect(DOM_ENTRY_VIEW.offsetFromBottom(scroller(), 'c')).toBe(60);
    expect(DOM_ENTRY_VIEW.offsetFromBottom(scroller(), '0')).toBe(0);
  });

  it('measures from the newest older entry for one that is not marked', () => {
    expect(DOM_ENTRY_VIEW.offsetFromBottom(scroller(), 'z')).toBe(60);
  });
});
