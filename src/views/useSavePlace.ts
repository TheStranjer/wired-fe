/**
 * When a window's reading place is taken (decision 22): 1 s after its scrolling
 * stops. Lines followed to the bottom count only in an attended window (its
 * pane focused, the tab visible), and nothing counts until the window's place
 * has been restored.
 */
import { useEffect, useRef } from 'react';

import type { ReadingPlaces } from './ReadingPlaces';
import type { PlaceTarget } from '../state/readingPlace';
import { focusedPane } from '../state/selectors';
import type { ScrollTracking, SeenCause } from '../ui/useScrollTracking';

/** How long scrolling has to rest before the place is taken. */
const SCROLL_STOP_MS = 1000;

/** The window's side of saving. */
type Saving = {
  readonly onSeen: ScrollTracking['onSeen'];
  /** Look again at what the window last showed, as when its restore ends. */
  readonly settle: () => void;
};

/** Whether what window `windowId` shows now counts as read. */
function counts(places: ReadingPlaces, windowId: string, cause: SeenCause): boolean {
  if (document.visibilityState === 'hidden') {
    return false;
  }
  return cause === 'scroll' || focusedPane(places.getState())?.windowId === windowId;
}

/** Save the place of window `windowId`; does nothing without places or a target. */
export function useSavePlace(
  places: ReadingPlaces | null,
  windowId: string,
  target: PlaceTarget | null,
): Saving {
  const cancelRef = useRef<(() => void) | null>(null);
  const bottomRef = useRef<(() => string | null) | null>(null);
  useEffect(() => () => cancelRef.current?.(), []);

  const schedule = (cause: SeenCause): void => {
    if (places === null || target === null || !counts(places, windowId, cause)) {
      return;
    }
    cancelRef.current?.();
    cancelRef.current = places.after(() => {
      const id = bottomRef.current?.() ?? null;
      const restored = places.keeper.isRestored(windowId);
      if (id !== null && restored && counts(places, windowId, cause)) {
        places.keeper.advance(target, id);
      }
    }, SCROLL_STOP_MS);
  };

  return {
    onSeen: (cause, bottomEntry) => {
      bottomRef.current = bottomEntry;
      schedule(cause);
    },
    settle: () => {
      schedule('follow');
    },
  };
}
