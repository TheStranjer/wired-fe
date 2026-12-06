/**
 * Puts the caret in a reply composer's text when its window opens (WFE-480):
 * the reply pops up as a float for the reader to type into, so the box takes
 * focus with the caret behind the mentions already in it. Only a reply that is
 * the active window when it mounts asks: a restored desk, or a composer opened
 * in the background, leaves focus where it was, and later changes of the
 * active window never pull it back.
 */

import { type RefObject, useEffect, useRef } from 'react';

import { useAppState } from '../../state/StateContext';

/**
 * Focuses {@link ref}'s textarea on mount when {@link isReply} and window
 * {@link windowId} is the active one.
 */
export function useFocusOnReply(
  ref: RefObject<HTMLTextAreaElement | null>,
  windowId: string,
  isReply: boolean,
): void {
  const active = useAppState().windows.activeId === windowId;
  const wantedRef = useRef(isReply && active);
  useEffect(() => {
    const box = ref.current;
    if (wantedRef.current && box !== null) {
      box.focus();
      box.setSelectionRange(box.value.length, box.value.length);
    }
  }, [ref]);
}
