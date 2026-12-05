/** Tests for a window's notification filter in the window list. */
import { describe, expect, it } from 'vitest';

import { setFilter } from './filter';
import { initialWindowsState } from './model';
import { windowsReducer } from './reducer';

describe(setFilter, () => {
  it('gives the named window its filter, through the window reducer', () => {
    const next = windowsReducer(initialWindowsState(), {
      type: 'setFilter',
      id: 'status',
      filter: 'polls',
    });

    expect(next.windows[0]?.filter).toBe('polls');
  });

  it('keeps the very same state for the filter it has, or an unknown window', () => {
    const state = initialWindowsState();

    expect(setFilter(state, 'status', 'all')).toBe(state);
    expect(setFilter(state, 'nowhere', 'polls')).toBe(state);
  });
});
