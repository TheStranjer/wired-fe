/**
 * Tests for opening the default timeline (WFE-502) where the hook cannot
 * reach: an account whose instance is not detected opens nothing and still
 * clears the pending flag.
 */
import { describe, expect, it, vi } from 'vitest';

import { openDefaultTimeline } from './openDefaultTimeline';
import { stateAfter } from '../test/appSessions';
import { accountOn, signedInOn } from '../test/backendSessions';
import type { Dispatch } from '../state/StateContext';

const WANDA = accountOn('https://wired.test', 'wanda');

describe(openDefaultTimeline, () => {
  it('opens nothing and clears the flag without capabilities', async () => {
    const dispatch = vi.fn<Dispatch>();

    await openDefaultTimeline(WANDA, stateAfter(signedInOn(WANDA, null)), dispatch);

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      type: 'defaultTimelinePending',
      pending: false,
    });
  });
});
