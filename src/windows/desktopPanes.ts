/**
 * Pane-level transitions on a single desktop (ARCHITECTURE.md decision 12): a
 * split tree plus floats with one focused pane. Desktop-level state (the list
 * of desktops, the active one, pane id allocation) lives in desktops.ts. Pure:
 * every function returns the input unchanged when nothing applies, and pane
 * ids are passed in.
 */
import { addFloat, findFloat, raiseFloat, removeFloat } from './floats';
import type { FloatRect, Floats } from './floats';
import { pushFocus } from './focusHistory';
import { findPane, panes, singlePane } from './splitTree';
import type { PaneLeaf, SplitDir, SplitTree } from './splitTree';
import { closePane, splitPane } from './splitTreeOps';

/** One desktop: a split tree (null when empty), floats above it and the focused pane or float. */
export type Desktop = {
  readonly tree: SplitTree | null;
  readonly floats: Floats;
  readonly focusedPaneId: string | null;
  /** The panes that had focus before it, oldest first; memory only, never saved (focusHistory.ts). */
  readonly focusHistory?: readonly string[];
};

/** A pane of a desktop wherever it sits: `rect` is null for a tree pane, its rectangle for a float. */
export type PlacedPane = {
  readonly paneId: string;
  readonly windowId: string;
  readonly rect: FloatRect | null;
};

/** A desktop with nothing on it. */
export const EMPTY_DESKTOP: Desktop = { tree: null, floats: [], focusedPaneId: null };

/** Whether the desktop has no split tree and no floats. */
export function isEmptyDesktop(desktop: Desktop): boolean {
  return desktop.tree === null && desktop.floats.length === 0;
}

/** The pane or float with this id, wherever it sits on the desktop, or null. */
export function findPlaced(desktop: Desktop, paneId: string): PlacedPane | null {
  const leaf = desktop.tree === null ? null : findPane(desktop.tree, paneId);
  if (leaf !== null) {
    return { paneId, windowId: leaf.windowId, rect: null };
  }
  return findFloat(desktop.floats, paneId);
}

/** The window shown by the focused pane or float, or null. */
export function focusedWindow(desktop: Desktop): string | null {
  if (desktop.focusedPaneId === null) {
    return null;
  }
  return findPlaced(desktop, desktop.focusedPaneId)?.windowId ?? null;
}

/** Every pane of the desktop, tree panes first, then floats bottom to top. */
export function shownPanes(desktop: Desktop): readonly Pick<PlacedPane, 'paneId' | 'windowId'>[] {
  const inTree = desktop.tree === null ? [] : panes(desktop.tree);
  return [...inTree, ...desktop.floats];
}

/** The last pane in tree order. */
function lastPane(tree: SplitTree): PaneLeaf {
  return tree.type === 'pane' ? tree : lastPane(tree.b);
}

/** The desktop's tree, floats and focus with `history` as its focus history; with an empty one the key is left off, as on a new desktop. */
export function withHistory(desktop: Desktop, history: readonly string[]): Desktop {
  const { tree, floats, focusedPaneId } = desktop;
  const base = { tree, floats, focusedPaneId };
  return history.length === 0 ? base : { ...base, focusHistory: history };
}

/** The desktop with focus on `paneId`, the pane that had it remembered for when `paneId` closes. */
export function withFocus(desktop: Desktop, paneId: string): Desktop {
  const history = pushFocus(desktop.focusHistory, desktop.focusedPaneId, paneId);
  return withHistory({ ...desktop, focusedPaneId: paneId }, history);
}

/** Focuses the pane or float `paneId`, raising a float; unchanged when the desktop has neither. */
export function focusDesktopPane(desktop: Desktop, paneId: string): Desktop {
  if (findFloat(desktop.floats, paneId) !== null) {
    return withFocus({ ...desktop, floats: raiseFloat(desktop.floats, paneId) }, paneId);
  }
  if (desktop.tree === null || findPane(desktop.tree, paneId) === null) {
    return desktop;
  }
  return desktop.focusedPaneId === paneId ? desktop : withFocus(desktop, paneId);
}

/**
 * Splits the focused tree pane (the last pane when a float or nothing has
 * focus) and focuses the new pane; an empty desktop gets its first pane.
 * Unchanged when `paneId` is already in the tree.
 */
export function splitDesktop(
  desktop: Desktop,
  dir: SplitDir,
  ...added: readonly [paneId: string, windowId: string]
): Desktop {
  const [paneId, windowId] = added;
  const { tree, focusedPaneId } = desktop;
  if (tree === null) {
    return withFocus({ ...desktop, tree: singlePane(paneId, windowId) }, paneId);
  }
  const focused = focusedPaneId === null ? null : findPane(tree, focusedPaneId);
  const target = focused ?? lastPane(tree);
  const split = splitPane(tree, target.paneId, dir, paneId, windowId);
  return split === tree ? desktop : withFocus({ ...desktop, tree: split }, paneId);
}

/** Moves the focused tree pane into a float under the same pane id. */
export function floatDesktopPane(desktop: Desktop): Desktop {
  const { tree, focusedPaneId } = desktop;
  const leaf = tree === null || focusedPaneId === null ? null : findPane(tree, focusedPaneId);
  if (tree === null || leaf === null) {
    return desktop;
  }
  return {
    ...desktop,
    tree: closePane(tree, leaf.paneId),
    floats: addFloat(desktop.floats, leaf.paneId, leaf.windowId),
  };
}

/** Moves the focused float into the tree as a `row` split beside the last pane (or alone). */
export function dockDesktopPane(desktop: Desktop): Desktop {
  const float =
    desktop.focusedPaneId === null ? null : findFloat(desktop.floats, desktop.focusedPaneId);
  if (float === null) {
    return desktop;
  }
  const floats = removeFloat(desktop.floats, float.paneId);
  const { tree } = desktop;
  if (tree === null) {
    return { ...desktop, floats, tree: singlePane(float.paneId, float.windowId) };
  }
  const docked = splitPane(tree, lastPane(tree).paneId, 'row', float.paneId, float.windowId);
  return { ...desktop, floats, tree: docked };
}

/** Adds a pane that came from another desktop, as a float when it has a rectangle, and focuses it. */
export function insertDesktopPane(desktop: Desktop, placed: PlacedPane): Desktop {
  if (placed.rect === null) {
    return splitDesktop(desktop, 'row', placed.paneId, placed.windowId);
  }
  const floats = addFloat(desktop.floats, placed.paneId, placed.windowId, placed.rect);
  return withFocus({ ...desktop, floats }, placed.paneId);
}
