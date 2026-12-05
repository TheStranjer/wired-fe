/**
 * Tests for the catch-up of a profile window no pane draws (decision 21): it
 * sends the current tab's query, and nothing while the buffer holds another
 * tab's list.
 */
import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ProfileCatchUp } from './ProfileFeed';
import type { AppAction } from '../../state/reducer';
import {
  MEDIA,
  NINE_WINDOW,
  PLAIN,
  POSTS,
  press,
  serveNine,
  showNine,
  usual,
} from '../../test/profileFeed';

/** One post in the window's buffer, loaded. */
const FILLED: readonly AppAction[] = [
  { type: 'statuses', windowId: NINE_WINDOW, statuses: [PLAIN], where: 'newer' },
  { type: 'load', windowId: NINE_WINDOW, load: 'loaded' },
];

describe(ProfileCatchUp, () => {
  it('catches up with the query of the tab the buffer holds', async () => {
    const asked = serveNine(usual);
    const relist: AppAction = { type: 'relist', windowId: NINE_WINDOW, listKey: 'media' };
    showNine(ProfileCatchUp, { tab: 'media', extra: [relist, ...FILLED] });

    press('catch up');

    await vi.waitFor(() => {
      expect(asked).toStrictEqual([MEDIA]);
    });

    expect(screen.queryByRole('log')).toBeNull();
  });

  it('asks nothing while the buffer holds another tab’s list', async () => {
    const asked = serveNine(usual);
    showNine(ProfileCatchUp, { tab: 'media', extra: FILLED });

    press('catch up');
    press('to posts');
    press('catch up');

    await vi.waitFor(() => {
      expect(asked).toStrictEqual([POSTS]);
    });
  });
});
