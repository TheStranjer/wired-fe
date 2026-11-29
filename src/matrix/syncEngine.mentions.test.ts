/**
 * Tests for the mention step of the sync loop (WFE-381): a response whose
 * message mentions the account is followed by one `matrixMentions` action, the
 * rooms the app state held before the response are what names come from, and a
 * focused room makes none.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setRoomFocus } from './roomFocus';
import { startSync } from './syncEngine';
import { FAKE_SESSION, fakes, response } from './syncEngineFixtures';
import { ok } from '../lib/result';
import { initialAppState } from '../state/appState';
import type { MatrixRoom } from '../state/matrixSyncRoom';
import { appReducer } from '../state/reducer';

const ROOM = '!room:wired.example';

/** A response in which bob mentions lain in {@link ROOM}. */
const MENTIONING = response('s1', {
  rooms: {
    join: {
      [ROOM]: {
        timeline: {
          events: [
            {
              event_id: '$m',
              type: 'm.room.message',
              sender: '@bob:wired.example',
              origin_server_ts: 1,
              content: { body: 'hi', 'm.mentions': { user_ids: [FAKE_SESSION.userId] } },
            },
          ],
        },
      },
    },
  },
});

/** The types of the actions the loop dispatched for one mentioning response. */
async function dispatchedTypes(): Promise<readonly string[]> {
  const { deps, dispatch } = fakes([ok(MENTIONING)]);
  const stop = startSync(FAKE_SESSION, dispatch, deps);
  await vi.advanceTimersByTimeAsync(0);
  stop();
  return dispatch.mock.calls.map(([action]) => action.type);
}

describe('the mention step of the loop', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    setRoomFocus(null);
  });

  it('dispatches matrixMentions after matrixSynced for a mentioning message', async () => {
    await expect(dispatchedTypes()).resolves.toStrictEqual(['matrixSynced', 'matrixMentions']);
  });

  it('dispatches no matrixMentions while the room is focused at the bottom', async () => {
    setRoomFocus({ accountKey: FAKE_SESSION.accountKey, roomId: ROOM, atBottom: true });

    await expect(dispatchedTypes()).resolves.toStrictEqual(['matrixSynced']);
  });

  it('names the room from the rooms the app state knows of the account', async () => {
    const known = appReducer(initialAppState(), {
      type: 'matrixSynced',
      accountKey: FAKE_SESSION.accountKey,
      response: response('s0', {
        rooms: {
          join: {
            [ROOM]: {
              state: {
                events: [
                  {
                    event_id: '$n',
                    type: 'm.room.name',
                    state_key: '',
                    sender: '@bob:wired.example',
                    origin_server_ts: 1,
                    content: { name: 'Known Room' },
                  },
                ],
              },
            },
          },
        },
      }),
    });
    const rooms = known.matrix.get(FAKE_SESSION.accountKey)?.rooms ?? new Map<string, MatrixRoom>();
    const { deps, dispatch } = fakes([ok(MENTIONING)]);

    const stop = startSync(FAKE_SESSION, dispatch, { ...deps, rooms: () => rooms });
    await vi.advanceTimersByTimeAsync(0);
    stop();

    const last = dispatch.mock.lastCall?.[0];

    expect(last?.type === 'matrixMentions' && last.notifications[0]?.matrix?.roomName).toBe(
      'Known Room',
    );
  });
});
