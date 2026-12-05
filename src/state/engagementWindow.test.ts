/**
 * Tests for the engagement window's transitions: its titles, one window per
 * list, stepping between lists, a saved desk keeping the list, and reactions
 * for a closed window changing nothing.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { DeskSnapshotSchema } from './deskSchema';
import { toSnapshot } from './deskSnapshot';
import { engagementStep, engagementWindowOpen } from './engagementWindow';
import { appReducer } from './reducer';
import { activeWindow, windowId } from '../windows/model';

const SUBJECT = { statusId: 's1', accountKey: 'k', label: null, acct: 'alice' };

describe(engagementWindowOpen, () => {
  it('names the post by its author without a label, and by the label with one', () => {
    expect(engagementWindowOpen(SUBJECT, 'boosts').title).toBe('who · post by @alice');
    expect(engagementWindowOpen({ ...SUBJECT, label: 'a3' }, 'boosts').title).toBe('who · [a3]');
  });

  it('gives each list its own window id', () => {
    expect(windowId(engagementWindowOpen(SUBJECT, 'boosts').ref)).toBe('engagement:k:s1:boosts');
  });

  it('keeps the list in a saved desk', () => {
    const state = appReducer(initialAppState(), {
      type: 'windows',
      action: engagementWindowOpen(SUBJECT, 'reactions'),
    });

    const saved = v.parse(DeskSnapshotSchema, toSnapshot(state, 1));

    expect(saved.windows[0]?.ref.tab).toBe('reactions');
  });
});

describe(engagementStep, () => {
  const state = appReducer(initialAppState(), {
    type: 'windows',
    action: engagementWindowOpen(SUBJECT, 'favourites'),
  });
  const win = activeWindow(state.windows);

  it('does nothing for the list already shown', () => {
    expect(engagementStep(win, 'favourites')).toStrictEqual([]);
  });

  it('replaces the window with the other list', () => {
    const next = engagementStep(win, 'boosts').reduce(
      (current, action) => appReducer(current, { type: 'windows', action }),
      state,
    );

    expect(next.windows.windows.map((each) => each.id)).toStrictEqual([
      'status',
      'engagement:k:s1:boosts',
    ]);
  });
});

describe('reactions for a closed window', () => {
  it('change nothing', () => {
    const state = initialAppState();

    const next = appReducer(state, { type: 'reactionAccounts', windowId: 'gone', reactions: [] });

    expect(next).toBe(state);
  });
});
