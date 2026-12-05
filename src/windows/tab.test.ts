/**
 * Tests for a window's profile tab: setting it, and an open that asks for one,
 * for a fresh window and for one already listed.
 */
import { describe, expect, it } from 'vitest';

import { initialWindowsState, windowId, type WindowRef, type WindowsState } from './model';
import { windowsReducer, type WindowsAction } from './reducer';
import { setTab } from './tab';

const REF: WindowRef = { kind: 'profile', accountKey: 'a', target: '9' };
const ID = windowId(REF);
const OPEN: WindowsAction = { type: 'open', ref: REF, title: '@nine' };

/** The window list after {@link actions}. */
function after(...actions: readonly WindowsAction[]): WindowsState {
  return actions.reduce(windowsReducer, initialWindowsState());
}

/** The profile window's tab in {@link state}. */
function tabOf(state: WindowsState): string | undefined {
  return state.windows.find((win) => win.id === ID)?.tab;
}

describe(setTab, () => {
  it('sets the tab of the window named', () => {
    expect(tabOf(after(OPEN, { type: 'setTab', id: ID, tab: 'media' }))).toBe('media');
  });

  it('changes nothing for no tab, the tab it has, or an unknown window', () => {
    const state = after(OPEN);

    expect(setTab(state, ID, undefined)).toBe(state);
    expect(setTab(state, ID, 'posts')).toBe(state);
    expect(setTab(state, 'nope', 'media')).toBe(state);
  });
});

describe('an open that asks for a tab', () => {
  it('gives a fresh window that tab', () => {
    expect(tabOf(after({ ...OPEN, tab: 'replies' }))).toBe('replies');
  });

  it('sets it on a window already open, and an open without one keeps it', () => {
    const asked = after(OPEN, { ...OPEN, tab: 'media' });

    expect(tabOf(asked)).toBe('media');
    expect(tabOf(windowsReducer(asked, OPEN))).toBe('media');
  });
});
