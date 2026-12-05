/**
 * The scroll of a jump to new posts (decision 21): each time the jump counter
 * moves, the marked line goes to the top of the scrollback, smoothly unless the
 * reader asked for reduced motion. A jump asked before the mount is not replayed.
 */

import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';

import { usePrefersReducedMotion } from './usePrefersReducedMotion';

/** The attribute marking where a jump lands, on a child of the scrollback. */
const TARGET = '[data-jump-target]';

/** Scroll {@link scrollRef} to its marked child whenever {@link seq} changes. */
export function useScrollJump(scrollRef: RefObject<HTMLElement | null>, seq: number): void {
  const reduced = usePrefersReducedMotion();
  const seenRef = useRef(seq);
  useLayoutEffect(() => {
    if (seq === seenRef.current) {
      return;
    }
    seenRef.current = seq;
    const element = scrollRef.current;
    const target = element?.querySelector<HTMLElement>(TARGET) ?? null;
    // jsdom implements no scrollTo.
    if (element !== null && target !== null && 'scrollTo' in element) {
      element.scrollTo({ top: target.offsetTop, behavior: reduced ? 'auto' : 'smooth' });
    }
  }, [seq, reduced, scrollRef]);
}
