/**
 * Where an account's home timeline is shown (decision 22): its `home` window
 * and the feeds with its `home` source, which accounts have one to check, which
 * pane to go to, and which lines of such a window are that home's.
 */
import type { AppState } from './appState';
import type { Buffer, LineData } from './buffer';
import { feedEntryMark } from './feedReadingPlace';
import { feedById } from './feeds';
import { entryIdOf, entryIdsOf, keepsMarker } from './readingPlace';
import { bufferFor, windowAccountKey } from './selectors';
import { compareIds } from '../lib/compareIds';
import { shownPanes } from '../windows/desktopPanes';
import type { Desktop } from '../windows/desktopPanes';
import type { WindowState } from '../windows/model';

/** Whether `win` shows the home timeline of `accountKey`. */
function showsHome(state: AppState, win: WindowState, accountKey: string): boolean {
  const { kind, target } = win.ref;
  if (kind === 'home') {
    return win.ref.accountKey === accountKey;
  }
  const feed = kind === 'feed' ? feedById(state.settings.feeds, target ?? '') : undefined;
  return (
    feed?.sources.some((ref) => ref.accountKey === accountKey && ref.source === 'home') === true
  );
}

/** The open windows showing the account's home. */
function homeWindowsOf(state: AppState, accountKey: string): readonly WindowState[] {
  return state.windows.windows.filter((win) => showsHome(state, win, accountKey));
}

/**
 * The accounts whose place is checked: those with a home marker and an open
 * window showing their home, the focused window's account first.
 */
export function accountsToCheck(state: AppState): readonly string[] {
  const focused = windowAccountKey(state, state.windows.activeId);
  return state.accounts
    .map((account) => account.key)
    .filter(
      (accountKey) =>
        keepsMarker(state, { accountKey, timeline: 'home' }) &&
        homeWindowsOf(state, accountKey).length > 0,
    )
    .toSorted((a, b) => Number(b === focused) - Number(a === focused));
}

/** A pane showing a home: its desktop's number (from 1), the pane and its window. */
type HomeSpot = {
  readonly desktop: number;
  readonly paneId: string;
  readonly windowId: string;
};

/** The panes of `desktop`, the focused one first. */
function focusedFirst(desktop: Desktop): ReturnType<typeof shownPanes> {
  const focused = desktop.focusedPaneId;
  return shownPanes(desktop).toSorted(
    (a, b) => Number(b.paneId === focused) - Number(a.paneId === focused),
  );
}

/** The pane to go to for the account's home: on the active desktop, else on any; null for none. */
export function findHomeSpot(state: AppState, accountKey: string): HomeSpot | null {
  const homes = new Set(homeWindowsOf(state, accountKey).map((win) => win.id));
  const { desktops, active } = state.layout;
  const spots = desktops.flatMap((desktop, index) =>
    focusedFirst(desktop)
      .filter((pane) => homes.has(pane.windowId))
      .map(({ paneId, windowId }) => ({ desktop: index + 1, paneId, windowId })),
  );
  return spots.find((spot) => spot.desktop === active + 1) ?? spots[0] ?? null;
}

/** What a search through a window's home lines goes on. */
export type HomeLines = {
  /** The loaded entry ids of the account's home, oldest first. */
  readonly ids: readonly string[];
  /** Changes each time an older page has been loaded. */
  readonly mark: unknown;
  /** Whether there is no older page to ask for. */
  readonly exhausted: boolean;
};

/**
 * The ids among `lines` of the account's own entries: every entry of a home or
 * notifications window, only the posts the account fetched in a feed.
 */
function idsOf(lines: readonly LineData[], isFeed: boolean, accountKey: string): readonly string[] {
  return isFeed
    ? entryIdsOf(lines.filter((line) => line.kind === 'post' && line.accountKey === accountKey))
    : entryIdsOf(lines);
}

/** A feed pages by its sources' cursors; every other window by its older cursor. */
function pagingOf(buffer: Buffer): Pick<HomeLines, 'mark' | 'exhausted'> {
  return buffer.feed === undefined
    ? { mark: buffer.olderCursor, exhausted: buffer.exhausted || buffer.olderCursor === null }
    : { mark: JSON.stringify(buffer.feed.cursors), exhausted: buffer.exhausted };
}

/** Whether window `windowId` is a feed. */
function isFeedWindow(state: AppState, windowId: string): boolean {
  return state.windows.windows.some((win) => win.id === windowId && win.ref.kind === 'feed');
}

/**
 * The lines of window `windowId` a place of `accountKey` is looked for in: all
 * of a home or notifications window's, only the account's posts of a feed.
 */
export function homeLinesOf(state: AppState, windowId: string, accountKey: string): HomeLines {
  const buffer = bufferFor(state, windowId);
  const ids = idsOf(buffer.lines, isFeedWindow(state, windowId), accountKey);
  return { ids, ...pagingOf(buffer) };
}

/**
 * What marks entry `id` of the account's home on the scrollback of window
 * `windowId`: the entry id itself, or in a feed the key of its line.
 */
export function homeMarkOf(
  state: AppState,
  windowId: string,
  { accountKey, id }: { readonly accountKey: string; readonly id: string },
): string {
  if (!isFeedWindow(state, windowId)) {
    return id;
  }
  return bufferFor(state, windowId).lines.reduce(
    (mark, line) =>
      line.kind === 'post' && line.accountKey === accountKey && line.status.id === id
        ? line.key
        : mark,
    id,
  );
}

/**
 * Whether the reader is at or past entry `id` in a window showing the account's
 * home: some entry no older than it stands at or above the bottom one seen.
 */
export function readPast(
  state: AppState,
  bottomsOf: (windowId: string) => readonly string[],
  { accountKey, id }: { readonly accountKey: string; readonly id: string },
): boolean {
  return homeWindowsOf(state, accountKey).some((win) => {
    const { lines } = bufferFor(state, win.id);
    const isFeed = win.ref.kind === 'feed';
    // A scrollback answers what marks its bottom line: in a feed, the line's key.
    const markOf = isFeed ? feedEntryMark : entryIdOf;
    return bottomsOf(win.id).some((bottom) => {
      const at = lines.findIndex((line) => markOf(line) === bottom);
      const above = idsOf(lines.slice(0, at + 1), isFeed, accountKey);
      return above.some((seen) => compareIds(seen, id) >= 0);
    });
  });
}
