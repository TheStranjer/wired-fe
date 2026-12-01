/**
 * Closing the focused pane or float hands focus back to the pane that had it
 * before (WFE-410), and falls back to position only when none remains.
 */
import { describe, expect, it } from 'vitest';

import { withFloats } from './desktopFixtures';
import { withFocus } from './desktopPanes';
import { removeDesktopPane } from './desktopRemove';
import {
  activeDesktop,
  closeFocusedPane,
  floatFocused,
  focusPane,
  initialDesktops,
  splitFocused,
} from './desktops';
import type { DesktopsState } from './desktops';
import { layoutReducer } from './layoutReducer';
import { moveFocus } from './paneFocus';

/** Opens a float showing `windowId` over whatever is focused, as an automatic float does. */
function openFloat(state: DesktopsState, windowId: string): DesktopsState {
  return floatFocused(splitFocused(state, 'row', windowId));
}

/** `p1` and `p2` side by side, focus on `p2`. */
function twoTreePanes(): DesktopsState {
  return splitFocused(initialDesktops('w1'), 'row', 'w2');
}

/** The focused pane id of the active desktop. */
function focused(state: DesktopsState): string | null {
  return activeDesktop(state).focusedPaneId;
}

describe('closing the focused float', () => {
  it('focuses the pane that had focus before the float opened, not the first pane', () => {
    const opened = openFloat(twoTreePanes(), 'w3');

    expect(focused(opened)).toBe('p3');
    expect(focused(closeFocusedPane(opened))).toBe('p2');
  });

  it('does the same for the close action', () => {
    const opened = openFloat(twoTreePanes(), 'w3');

    expect(focused(layoutReducer(opened, { type: 'closePane' }))).toBe('p2');
  });

  it('keeps the history through several nested floats', () => {
    const nested = openFloat(openFloat(twoTreePanes(), 'w3'), 'w4');
    const once = closeFocusedPane(nested);
    const twice = closeFocusedPane(once);

    expect([focused(nested), focused(once), focused(twice)]).toStrictEqual(['p4', 'p3', 'p2']);
  });

  it('falls back to the first pane when the previous window is gone', () => {
    const opened = withFocus(withFloats(), 'p2');
    const gone = removeDesktopPane(opened, 'p3');

    expect(gone.focusHistory).toBeUndefined();
    expect(removeDesktopPane(gone, 'p2').focusedPaneId).toBe('p1');
  });

  it('forgets a pane that closed while it was not focused', () => {
    const opened = openFloat(twoTreePanes(), 'w3');
    const gone = removeDesktopPane(activeDesktop(opened), 'p1');

    expect(gone.focusHistory).toStrictEqual(['p2']);
  });

  it('follows focus moves made by the user, not only new windows', () => {
    const opened = openFloat(twoTreePanes(), 'w3');
    const moved = focusPane(focusPane(opened, 'p1'), 'p2');

    expect(focused(closeFocusedPane(focusPane(moved, 'p3')))).toBe('p2');
  });

  it('follows focus stepped with the keyboard', () => {
    const stepped = moveFocus(openFloat(twoTreePanes(), 'w3'), 'prev');

    expect(focused(closeFocusedPane(stepped))).toBe('p3');
  });
});

describe('closing the focused tree pane', () => {
  it('focuses the pane that had focus before, not the sibling', () => {
    const three = splitFocused(twoTreePanes(), 'row', 'w3');
    const back = focusPane(focusPane(three, 'p1'), 'p3');

    expect(focused(closeFocusedPane(back))).toBe('p1');
  });

  it('raises a float that gets its focus back', () => {
    const back = withFocus(withFocus(withFloats(), 'p2'), 'p1');
    const closed = removeDesktopPane(back, 'p1');

    expect(closed.focusedPaneId).toBe('p2');
    expect(closed.floats.map((float) => float.paneId)).toStrictEqual(['p3', 'p2']);
  });

  it('keeps the focus when another pane closes', () => {
    const opened = openFloat(twoTreePanes(), 'w3');
    const closed = removeDesktopPane(activeDesktop(opened), 'p1');

    expect(closed.focusedPaneId).toBe('p3');
  });
});
