/**
 * What a scrollback tells whoever keeps the reading place (decision 22): the
 * reader's own scrolling, and new lines it followed to the bottom; and the way
 * to put an entry at its bottom. Scrolls the scrollback makes itself are told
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
};

/** A scrollback's link to the reading place. */
export type ScrollTracking = {
  /** Filled with the {@link ScrollHandle} while the scrollback is mounted. */
  readonly handle: Ref<ScrollHandle>;
  readonly view: EntryView;
  /** Called with a way to ask, later, which entry is at the bottom. */
  readonly onSeen: (cause: SeenCause, bottomEntry: () => string | null) => void;
};

/** What the scrollback reports to. */
type Tracker = {
  /** After a render: where the view stood before it, and the last line's key. */
  readonly committed: (element: HTMLElement, before: number, lastKey: string | null) => void;
  /** The view scrolled. */
  readonly scrolled: (element: HTMLElement) => void;
};

/** Tell `tracking`, if any, that the view of `element` changed. */
function report(
  tracking: ScrollTracking | undefined,
  cause: SeenCause,
  element: HTMLElement,
): void {
  tracking?.onSeen(cause, () => tracking.view.bottomEntry(element));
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
  const lastKeyRef = useRef<string | null>(null);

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
  }));

  const tracker: Tracker = {
    committed: (element, before, lastKey) => {
      if (element.scrollTop !== before) {
        ownTopRef.current = element.scrollTop;
      }
      if (lastKey !== lastKeyRef.current && wasAtBottomRef.current) {
        report(tracking, 'follow', element);
      }
      lastKeyRef.current = lastKey;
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
