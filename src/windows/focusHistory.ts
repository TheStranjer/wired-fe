/**
 * The focus history of one desktop (ARCHITECTURE.md decision 12): the panes
 * that had focus before the current one, oldest first, so closing the focused
 * pane or float hands focus back to the one that had it instead of whichever
 * pane comes first. Pure lists of pane ids; the desktop keeps the list in
 * memory only, it is not part of the saved desk.
 */

/** How many earlier panes a desktop remembers. */
const MAX_HISTORY = 16;

/** The history after focus moves from `previous` to `next`: `previous` goes on the end, once, and `next` is no longer in it. */
export function pushFocus(
  history: readonly string[] | undefined,
  previous: string | null,
  next: string,
): readonly string[] {
  const kept = (history ?? []).filter((id) => id !== previous && id !== next);
  const grown = previous === null || previous === next ? kept : [...kept, previous];
  return grown.slice(-MAX_HISTORY);
}

/** The history without the panes `isOpen` rejects, so the last one is the pane to hand focus back to. */
export function stillOpen(
  history: readonly string[] | undefined,
  isOpen: (paneId: string) => boolean,
): readonly string[] {
  return (history ?? []).filter(isOpen);
}
