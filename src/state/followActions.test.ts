/**
 * Tests for the pages a follows window takes: turned over, older ones above,
 * an account listed once, the hiding handle kept, and nothing for a window
 * that is not open.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { followsWindowOpen } from './followsWindow';
import { appReducer } from './reducer';
import { bufferFor } from './selectors';
import type { Account } from '../api/schemas/account';
import { status } from '../test/fixtures';
import { windowId } from '../windows/model';

const OPEN = followsWindowOpen({ id: '9', handle: 'nine@m.example' }, null, 'followers');
const WINDOW = windowId(OPEN.ref);
const OPENED = appReducer(initialAppState(), { type: 'windows', action: OPEN });

function account(id: string): Account {
  return { ...status('s').account, id };
}

function idsOf(state: typeof OPENED): readonly string[] {
  return bufferFor(state, WINDOW).follows?.accounts.map((one) => one.id) ?? [];
}

describe('the follow pages of a window', () => {
  it('lists the accounts oldest first, each older page above, each account once', () => {
    const first = appReducer(OPENED, {
      type: 'followPages',
      windowId: WINDOW,
      pages: [{ accounts: [account('4'), account('3')], hiddenHandle: null }],
    });
    const second = appReducer(first, {
      type: 'followPages',
      windowId: WINDOW,
      pages: [{ accounts: [account('3'), account('2'), account('1')], hiddenHandle: null }],
    });

    expect(idsOf(first)).toStrictEqual(['3', '4']);
    expect(idsOf(second)).toStrictEqual(['1', '2', '3', '4']);
  });

  it('keeps the handle of whoever hides the list', () => {
    const hidden = appReducer(OPENED, {
      type: 'followPages',
      windowId: WINDOW,
      pages: [
        { accounts: [], hiddenHandle: 'nine@m.example' },
        { accounts: [], hiddenHandle: null },
      ],
    });

    expect(bufferFor(hidden, WINDOW).follows?.hiddenHandle).toBe('nine@m.example');
  });

  it('changes nothing for a window that is not open', () => {
    const next = appReducer(OPENED, { type: 'followPages', windowId: 'gone', pages: [] });

    expect(next).toBe(OPENED);
  });
});
