/**
 * Tests that streamed notifications respect the window's filter: off-filter
 * ones are not added, and still count unread.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import type { AppState } from './appState';
import { appReducer } from './reducer';
import { streamActions } from './streamActions';
import { type Notification, NotificationSchema } from '../api/schemas/notification';
import type { NotificationFilter } from '../lib/notificationFilter';
import { TEST_DATE } from '../test/fixtures';
import { MINE, offscreen, wireActor } from '../test/streamWindows';
import { type WindowRef, windowId } from '../windows/model';

const NOTIFS: WindowRef = { kind: 'notifications', accountKey: MINE, target: null };
const WINDOW = windowId(NOTIFS);

/** A notification of the wire type {@link type}. */
function arrival(type: string): Notification {
  return v.parse(NotificationSchema, {
    id: type,
    type,
    created_at: TEST_DATE,
    account: wireActor('ally'),
  });
}

/** The state after {@link type} streams into the hidden window filtered by {@link filter}. */
function after(filter: NotificationFilter, type: string): AppState {
  const state = appReducer(offscreen(NOTIFS), {
    type: 'windows',
    action: { type: 'setFilter', id: WINDOW, filter },
  });
  const event = { kind: 'notification', stream: [], notification: arrival(type) } as const;
  return streamActions(state, MINE, event).reduce(appReducer, state);
}

/** The notifications window of {@link state}. */
function shown(state: AppState) {
  return state.windows.windows.find((win) => win.id === WINDOW);
}

describe('a streamed notification and the window’s filter', () => {
  it('is added when the filter lets its kind through', () => {
    const state = after('favourites', 'favourite');

    expect(state.buffers.get(WINDOW)?.lines).toHaveLength(1);
  });

  it('is not added off-filter, and still counts unread', () => {
    const state = after('boosts', 'favourite');

    expect(state.buffers.get(WINDOW)?.lines).toHaveLength(0);
    expect(shown(state)).toMatchObject({ unread: 1, highlight: false });
  });

  it('highlights the badge for an off-filter mention', () => {
    expect(shown(after('boosts', 'mention'))).toMatchObject({ unread: 1, highlight: true });
  });
});
