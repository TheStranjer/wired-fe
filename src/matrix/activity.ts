/**
 * Watching the reader's attention (WFE-378): whether the page is visible
 * (Page Visibility API) and when it was last used. Any key, pointer, wheel or
 * touch event on the document counts as use, and so does the page becoming
 * visible again. The app tracks no input activity of its own, so this is the
 * one place that does; `outgoingPresence` turns it into a presence.
 */
import type { Activity } from './outgoingPresence';

/** The input events that count as the reader using the page. */
const ACTIVITY_EVENTS = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'] as const;

/** A running watch: the {@link Activity} it reports, and how to stop listening. */
export type ActivityWatch = Activity & { readonly stop: () => void };

/** Starts watching {@link doc}. */
export function watchActivity(doc: Document): ActivityWatch {
  let lastUsed = Date.now();
  const touch = (): void => {
    lastUsed = Date.now();
  };
  const onVisibility = (): void => {
    if (doc.visibilityState === 'visible') {
      touch();
    }
  };
  for (const type of ACTIVITY_EVENTS) {
    doc.addEventListener(type, touch, { passive: true });
  }
  doc.addEventListener('visibilitychange', onVisibility);
  return {
    visible: () => doc.visibilityState === 'visible',
    idleMs: () => Date.now() - lastUsed,
    stop: () => {
      for (const type of ACTIVITY_EVENTS) {
        doc.removeEventListener(type, touch);
      }
      doc.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
