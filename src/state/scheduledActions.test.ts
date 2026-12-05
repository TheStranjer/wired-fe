/**
 * Tests for the scheduled window's list and for the posting paths that answer
 * with a schedule: no scrollback takes it, only the open window's list may.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { accountWindowOpen } from './accountWindow';
import { postAsAccount } from './postAsWindowAccount';
import { postStatus } from './postStatus';
import { type AppAction, appReducer } from './reducer';
import { shownScheduled } from './scheduledActions';
import type { PostContext } from './windowKind';
import wired from '../api/fixtures/scheduled/wired.json';
import { SCHEDULE_LAIN, SCHEDULE_ORIGIN, scheduledAt, scheduleState } from '../test/scheduled';
import { server } from '../test/server';

const KEY = SCHEDULE_LAIN.key;
const OPENED = appReducer(scheduleState(), {
  type: 'windows',
  action: accountWindowOpen('scheduled', SCHEDULE_LAIN, KEY),
});
const AT = new Date(2026, 11, 5, 10, 0).toISOString();

function serve(): void {
  server.use(
    http.post(`${SCHEDULE_ORIGIN}/api/v1/statuses`, () =>
      HttpResponse.json({ ...wired.scheduled, scheduled_at: AT }),
    ),
  );
}

describe('the scheduled list', () => {
  it('takes changes only once loaded, soonest first', () => {
    const put: AppAction = {
      type: 'scheduled',
      accountKey: KEY,
      change: { kind: 'put', item: scheduledAt('b', 11) },
    };

    expect(appReducer(OPENED, put)).toBe(OPENED);
    expect(appReducer(scheduleState(), put).buffers.size).toBe(1);

    const loaded = appReducer(OPENED, {
      type: 'scheduled',
      accountKey: KEY,
      change: { kind: 'load', items: [scheduledAt('c', 12), scheduledAt('a', 10)] },
    });

    expect(shownScheduled(appReducer(loaded, put), KEY)?.map((item) => item.id)).toStrictEqual([
      'a',
      'b',
      'c',
    ]);
  });
});

describe('a post answered with a schedule', () => {
  it.each([
    ['a timeline', postStatus],
    ['a window without one', postAsAccount],
  ])('is only announced by %s', async (_name, poster) => {
    serve();
    const dispatch = vi.fn<PostContext['dispatch']>();
    const context = { state: OPENED, dispatch, now: () => new Date() };

    await poster(context, {
      accountKey: KEY,
      windowId: 'status',
      draft: { text: 'later', scheduledAt: AT },
    });

    expect(dispatch.mock.calls.map(([action]) => action.type)).toStrictEqual([
      'scheduled',
      'print',
    ]);
    expect(dispatch).toHaveBeenLastCalledWith(
      expect.objectContaining({ text: 'Scheduled for 2026-12-05 10:00.' }),
    );
  });
});
