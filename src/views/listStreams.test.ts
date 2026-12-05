/**
 * Tests for how lists stay current: the `list` stream a list window and a list
 * feed source ask for, the frames that join it, and the catch-up poll that
 * covers a stream that is down.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { startPollFallback } from './pollFallback';
import { sourceTopic, wantedStreams } from './streamTopics';
import { connectStream, subscriptionKey } from '../api/streamClient';
import type { AppAction } from '../state/reducer';
import { FakeSocket } from '../test/fakeSocket';
import { status } from '../test/fixtures';
import { manualScheduler } from '../test/manualScheduler';
import { server } from '../test/server';
import { MINE, ORIGIN, offscreen } from '../test/streamWindows';
import { type WindowRef, windowId } from '../windows/model';

const LIST: WindowRef = { kind: 'list', accountKey: MINE, target: '7' };
const LISTS: WindowRef = { kind: 'lists', accountKey: MINE, target: null };
const EMPTY: WindowRef = { kind: 'list', accountKey: MINE, target: null };

describe('the list stream', () => {
  it('is asked for by a list window and a list source', () => {
    const { windows } = offscreen(LIST, LISTS, EMPTY).windows;

    expect(wantedStreams(windows, MINE, [])).toStrictEqual([
      { stream: 'user' },
      { stream: 'list', list: '7' },
    ]);
    expect(sourceTopic('list:7')).toStrictEqual({ stream: 'list', list: '7' });
  });

  it('is joined with the list’s id and keyed by it', () => {
    FakeSocket.reset();
    const connection = connectStream(() => ({ origin: ORIGIN, token: 't' }), {
      onEvent: vi.fn(),
      onStatus: vi.fn(),
    });
    connection.subscribe({ stream: 'list', list: '7' });

    FakeSocket.instances[0]?.open();

    expect(FakeSocket.instances[0]?.sent).toStrictEqual([
      '{"type":"subscribe","stream":"list","list":"7"}',
    ]);
    expect(subscriptionKey({ stream: 'list', list: '7' })).toBe('list:7');

    connection.close();
  });
});

describe('the catch-up poll', () => {
  it('delivers the newest posts of each open list, and nothing for a failure', async () => {
    const other: WindowRef = { kind: 'list', accountKey: MINE, target: '8' };
    server.use(
      http.get(`${ORIGIN}/api/v1/timelines/home`, () => HttpResponse.json([])),
      http.get(`${ORIGIN}/api/v1/notifications`, () => HttpResponse.json([])),
      http.get(`${ORIGIN}/api/v1/timelines/list/7`, () => HttpResponse.json([status('1')])),
      http.get(`${ORIGIN}/api/v1/timelines/list/8`, () => HttpResponse.json({}, { status: 500 })),
    );
    const state = offscreen(LIST, other, LISTS, EMPTY);
    const dispatched: AppAction[] = [];
    const clock = manualScheduler();
    startPollFallback(
      { refresher: null, getState: () => state, dispatch: (action) => dispatched.push(action) },
      MINE,
      clock.schedule,
    );

    clock.tick();

    await vi.waitFor(() => {
      expect(dispatched).toMatchObject([
        { type: 'statuses', windowId: windowId(LIST), where: 'newer' },
      ]);
    });
  });
});
