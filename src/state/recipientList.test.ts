/**
 * Tests for the recipient list's state (WFE-478): opening a window's list,
 * closing it, and closing a list that is not the open one — which leaves the
 * open one alone.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { appReducer } from './reducer';

describe('the recipientList action', () => {
  it('starts closed', () => {
    expect(initialAppState().recipientList).toBeNull();
  });

  it('opens the list of a window', () => {
    const state = appReducer(initialAppState(), {
      type: 'recipientList',
      windowId: 'w',
      open: true,
    });

    expect(state.recipientList).toBe('w');
  });

  it('closes the list of the window that has it open', () => {
    const open = appReducer(initialAppState(), {
      type: 'recipientList',
      windowId: 'w',
      open: true,
    });

    const closed = appReducer(open, { type: 'recipientList', windowId: 'w', open: false });

    expect(closed.recipientList).toBeNull();
  });

  it('leaves another window’s open list alone when closing one that is not open', () => {
    const open = appReducer(initialAppState(), {
      type: 'recipientList',
      windowId: 'w',
      open: true,
    });

    const same = appReducer(open, { type: 'recipientList', windowId: 'other', open: false });

    expect(same.recipientList).toBe('w');
  });

  it('moves the open list to the window that asks', () => {
    const open = appReducer(initialAppState(), {
      type: 'recipientList',
      windowId: 'w',
      open: true,
    });

    const moved = appReducer(open, { type: 'recipientList', windowId: 'v', open: true });

    expect(moved.recipientList).toBe('v');
  });

  it('keeps the same state when the list is already open for that window', () => {
    const open = appReducer(initialAppState(), {
      type: 'recipientList',
      windowId: 'w',
      open: true,
    });

    const again = appReducer(open, { type: 'recipientList', windowId: 'w', open: true });

    expect(again.recipientList).toBe('w');
  });
});
