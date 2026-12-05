/**
 * Tests for where the "new" divider sits when a row is not simply one line
 * (decisions 15 and 21): a grouped notification card, and a listen.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BufferView } from './BufferView';
import type { AppState } from '../state/appState';
import { AppStateProvider } from '../state/StateContext';
import { HOME_ID, LEFT, after, freshDesk } from '../test/freshDesk';
import { from } from '../test/groupNotes';
import { listen } from '../test/listens';

/** The text of each thing the home window's log holds over {@link state}. */
function drawn(state: AppState): readonly string[] {
  render(
    <AppStateProvider initial={state}>
      <BufferView label="home" windowId={HOME_ID} />
    </AppStateProvider>,
  );
  return Array.from(screen.getByRole('log').children, (line) => line.textContent);
}

describe('the new divider', () => {
  it('sits above a grouped card that holds the first new notification', () => {
    const state = after(freshDesk(), { type: 'settings', settings: { density: 'cards' } }, LEFT, {
      type: 'notifications',
      windowId: HOME_ID,
      notifications: [from('b'), from('a')],
      where: 'newer',
    });

    const rows = drawn(state);

    expect(rows).toHaveLength(3);
    expect(rows[1]).toBe('── 2 new ──');
  });

  it('marks a new listen as it does a post', () => {
    const state = after(freshDesk(), LEFT, {
      type: 'listens',
      windowId: HOME_ID,
      listens: [listen('a')],
      where: 'newer',
    });

    const rows = drawn(state);

    expect(rows[1]).toBe('── 1 new ──');
  });
});
