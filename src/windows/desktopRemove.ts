/**
 * Closing a pane or float on a single desktop (ARCHITECTURE.md decision 12).
 * The focus a close leaves behind comes from the desktop's focus history
 * (focusHistory.ts) first and from position second. Pure: the desktop comes
 * back unchanged when the pane is unknown.
 */
import { findPlaced, withHistory } from './desktopPanes';
import type { Desktop } from './desktopPanes';
import { findFloat, raiseFloat, removeFloat } from './floats';
import type { Floats } from './floats';
import { stillOpen } from './focusHistory';
import { findPane } from './splitTree';
import type { PaneLeaf, SplitTree } from './splitTree';
import { closePane } from './splitTreeOps';

/** The first pane in tree order. */
function firstPane(tree: SplitTree): PaneLeaf {
  return tree.type === 'pane' ? tree : firstPane(tree.a);
}

/** The subtree that takes the place of the pane `paneId` when it closes, or null. */
function siblingOf(tree: SplitTree, paneId: string): SplitTree | null {
  if (tree.type === 'pane') {
    return null;
  }
  if (tree.a.type === 'pane' && tree.a.paneId === paneId) {
    return tree.b;
  }
  if (tree.b.type === 'pane' && tree.b.paneId === paneId) {
    return tree.a;
  }
  return siblingOf(tree.a, paneId) ?? siblingOf(tree.b, paneId);
}

/** The id of the topmost float, or null. */
function topFloatId(floats: Floats): string | null {
  return floats.at(-1)?.paneId ?? null;
}

/** Removes a tree pane; focus moves to the sibling that took its place, else the topmost float. */
function removeTreePane(desktop: Desktop, tree: SplitTree, paneId: string): Desktop {
  const sibling = siblingOf(tree, paneId);
  const fallback = sibling === null ? topFloatId(desktop.floats) : firstPane(sibling).paneId;
  return {
    ...desktop,
    tree: closePane(tree, paneId),
    focusedPaneId: desktop.focusedPaneId === paneId ? fallback : desktop.focusedPaneId,
  };
}

/** Removes a float; focus moves to the next topmost float, else the first tree pane. */
function removeFloatPane(desktop: Desktop, paneId: string): Desktop {
  const floats = removeFloat(desktop.floats, paneId);
  const first = desktop.tree === null ? null : firstPane(desktop.tree).paneId;
  return {
    ...desktop,
    floats,
    focusedPaneId:
      desktop.focusedPaneId === paneId ? (topFloatId(floats) ?? first) : desktop.focusedPaneId,
  };
}

/** Removes the pane or float `paneId` and picks the focus by position; unchanged when unknown. */
function dropPane(desktop: Desktop, paneId: string): Desktop {
  if (desktop.tree !== null && findPane(desktop.tree, paneId) !== null) {
    return removeTreePane(desktop, desktop.tree, paneId);
  }
  return findFloat(desktop.floats, paneId) === null ? desktop : removeFloatPane(desktop, paneId);
}

/**
 * Removes the pane or float `paneId`. When it had focus, focus goes back to
 * the most recent pane of the focus history that is still open, else to the
 * sibling, the topmost float or the first pane. Unchanged when unknown.
 */
export function removeDesktopPane(desktop: Desktop, paneId: string): Desktop {
  const dropped = dropPane(desktop, paneId);
  if (dropped === desktop) {
    return desktop;
  }
  const open = stillOpen(desktop.focusHistory, (id) => findPlaced(dropped, id) !== null);
  const back = desktop.focusedPaneId === paneId ? open.at(-1) : undefined;
  if (back === undefined) {
    return withHistory(dropped, open);
  }
  const raised = { ...dropped, floats: raiseFloat(dropped.floats, back), focusedPaneId: back };
  return withHistory(raised, open.slice(0, -1));
}
