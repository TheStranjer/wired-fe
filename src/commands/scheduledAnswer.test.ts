/**
 * Tests that the commands which post by themselves put a scheduled answer into
 * no window: it is not a post yet.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';

import { command as dm } from './defs/dm';
import { addToActiveWindow } from './ownStream';
import wired from '../api/fixtures/scheduled/wired.json';
import { appReducer } from '../state/reducer';
import { fakeCommandContext } from '../test/commandContext';
import { SCHEDULE_LAIN, SCHEDULE_ORIGIN, scheduledAt, scheduleState } from '../test/scheduled';
import { server } from '../test/server';

const DM = appReducer(scheduleState(), {
  type: 'windows',
  action: {
    type: 'open',
    ref: { kind: 'dm', accountKey: SCHEDULE_LAIN.key, target: 'bob@wired.example' },
    title: 'dm/bob',
  },
});

describe('a command answered with a schedule', () => {
  it('adds nothing to the active window or the dm window', async () => {
    server.use(
      http.post(`${SCHEDULE_ORIGIN}/api/v1/statuses`, () => HttpResponse.json(wired.scheduled)),
    );
    const context = fakeCommandContext({ state: DM, windows: DM.windows });

    addToActiveWindow(context, { kind: 'scheduled', scheduled: scheduledAt('a', 10) });
    const outcome = await dm.run('@bob@wired.example hi', context);

    expect(outcome.ok).toBe(true);
    expect(context.dispatch).not.toHaveBeenCalled();
  });
});
