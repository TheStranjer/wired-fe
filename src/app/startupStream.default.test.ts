/**
 * Tests for the pending default timeline at startup (WFE-502): a start with no
 * saved desk and an active account marks it, whether the per-account windows
 * open or not is what decides, and a stream feed or no account leaves it be.
 */
import { describe, expect, it, vi } from 'vitest';

import { type StreamDeps, openDefaultWindows } from './startupStream';
import type { FeedSpec } from '../state/feeds';
import type { AppAction } from '../state/reducer';
import { DEFAULT_SETTINGS } from '../state/settings';
import type { Dispatch } from '../state/StateContext';
import { LAIN } from '../test/deskFixtures';

const PENDING = { type: 'defaultTimelinePending', pending: true };

const STREAM: FeedSpec = {
  id: 'f1',
  name: 'stream',
  sources: [{ accountKey: LAIN.key, source: 'home' }],
  auto: true,
};

/** Opens the default windows with {@link feeds} and the accounts given; returns what was dispatched. */
function open(
  feeds: readonly FeedSpec[],
  accounts: (typeof LAIN)[],
  activeKey: string | null,
): readonly AppAction[] {
  const dispatch = vi.fn<Dispatch>();
  const deps: StreamDeps = { dispatch, now: () => new Date('2026-12-15T10:00:00.000Z') };

  openDefaultWindows(deps, {
    settings: { ...DEFAULT_SETTINGS, feeds, streamMade: true },
    accounts,
    activeKey,
  });

  return dispatch.mock.calls.map(([action]) => action);
}

describe('openDefaultWindows and the default timeline', () => {
  it('marks it pending after the per-account windows', () => {
    const actions = open([], [LAIN], LAIN.key);

    expect(actions.at(-1)).toStrictEqual(PENDING);
    expect(actions).toHaveLength(3);
  });

  it('leaves it alone when the stream feed opens', () => {
    expect(open([STREAM], [LAIN], LAIN.key)).not.toContainEqual(PENDING);
  });

  it('leaves it alone with no account', () => {
    expect(open([], [], null)).not.toContainEqual(PENDING);
  });
});
