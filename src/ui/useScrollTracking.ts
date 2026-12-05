/**
 * What a scrollback tells whoever keeps the reading place (decision 22): the
 * reader's own scrolling, and new lines it followed to the bottom; which entry
 * is at its bottom now; and the way to put an entry there. Scrolls the scrollback makes itself are told
 * apart from the reader's by the position it left them at.
 */
import { type RefObject, useImperativeHandle, useRef, type Ref } from 'react';

import { isAtBottom } from './atBottom';
import type { EntryView } from './entryView';

/** Why the view may show something new: the reader scrolled, or lines arrived under it. */
export type SeenCause = 'scroll' | 'follow';

/** What a scrollback can be told to do. */
export type ScrollHandle = {
  readonly scrollToEntry: (id: string) => void;
  /** The bottom-most entry fully visible now, or null. */
  readonly bottomEntry: () => string | null;
};

/** A scrollback's link to the reading place. */
export type ScrollTracking = {
  /** Filled with the {@link ScrollHandle} while the scrollback is mounted. */
  readonly handle: Ref<ScrollHandle>;
  readonly view: EntryView;
  /** Called with a way to ask, later, which entries are fully visible, top to bottom. */
  readonly onSeen: (cause: SeenCause, visibleEntries: () => readonly string[]) => void;
};

/** What the scrollback reports to. */
type Tracker = {
  /** After a render: where the view stood before it, and what marks the last line. */
  readonly committed: (element: HTMLElement, before: number, last: string | null) => void;
  /** The view scrolled. */
  readonly scrolled: (element: HTMLElement) => void;
};

/** Tell `tracking`, if any, that the view of `element` changed. */
function report(
  tracking: ScrollTracking | undefined,
  cause: SeenCause,
  element: HTMLElement,
): void {
  tracking?.onSeen(cause, () => tracking.view.visibleEntries(element));
}

/**
 * The scrollback's "was at the bottom" flag, which it follows output by, and
 * its {@link Tracker}.
 */
export function useScrollTracking(
  scrollRef: RefObject<HTMLDivElement | null>,
  tracking: ScrollTracking | undefined,
): readonly [RefObject<boolean>, Tracker] {
  const wasAtBottomRef = useRef(true);
  const ownTopRef = useRef<number | null>(null);
  const lastRef = useRef<string | null>(null);

  useImperativeHandle(tracking?.handle, () => ({
    scrollToEntry: (id: string) => {
      const element = scrollRef.current;
      if (element === null || tracking === undefined) {
        return;
      }
      element.scrollTop += tracking.view.offsetFromBottom(element, id);
      ownTopRef.current = element.scrollTop;
      wasAtBottomRef.current = isAtBottom(element);
    },
    bottomEntry: () => {
      const element = scrollRef.current;
      if (element === null || tracking === undefined) {
        return null;
      }
      return tracking.view.visibleEntries(element).at(-1) ?? null;
    },
  }));

  const tracker: Tracker = {
    committed: (element, before, last) => {
      if (element.scrollTop !== before) {
        ownTopRef.current = element.scrollTop;
      }
      if (last !== lastRef.current && wasAtBottomRef.current) {
        report(tracking, 'follow', element);
      }
      lastRef.current = last;
    },
    scrolled: (element) => {
      wasAtBottomRef.current = isAtBottom(element);
      if (element.scrollTop !== ownTopRef.current) {
        ownTopRef.current = null;
        report(tracking, 'scroll', element);
      }
    },
  };
  return [wasAtBottomRef, tracker];
}
