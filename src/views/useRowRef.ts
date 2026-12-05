/** Keeping the selected entry of a scrollback in view. */
import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/**
 * Keep an entry the selection just moved onto inside its scrollback, nearest
 * edge so a fully visible one does not jump. jsdom implements no scrollIntoView
 * at all, so the view asks the element whether it has one before calling it.
 */
function scrollRowIntoView(row: HTMLElement | null): void {
  if (row !== null && 'scrollIntoView' in row) {
    row.scrollIntoView({ block: 'nearest' });
  }
}

/** The post's DOM node, which the view keeps in view whenever {@link selected} turns true. */
export function useRowRef(selected: boolean): RefObject<HTMLElement | null> {
  const rowRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (selected) {
      scrollRowIntoView(rowRef.current);
    }
  }, [selected]);
  return rowRef;
}
