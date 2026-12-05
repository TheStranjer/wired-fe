/** Tests for the `hide` action: such a post never reaches a scrollback (decision 15). */
import { describe, expect, it } from 'vitest';

import type { AppState } from './appState';
import { notificationItem, postItem } from './feedItem';
import { appReducer } from './reducer';
import { bufferFor } from './selectors';
import { streamActions } from './streamActions';
import { FILTER_ACCOUNT, FILTER_HOME_ID, filterDesk, serverFiltered } from '../test/filterDesk';
import { notification, status } from '../test/fixtures';

const HIDDEN = serverFiltered('h', 'hide');
const KEPT = status('k');
const SOURCE = { accountKey: FILTER_ACCOUNT.key, source: 'home' } as const;

/** The keys on the home window's scrollback. */
function keys(state: AppState): readonly string[] {
  return bufferFor(state, FILTER_HOME_ID).lines.map((line) => line.key);
}

describe('a hidden post', () => {
  it('gets no line and no label from a page of statuses', () => {
    const state = filterDesk({ statuses: [KEPT, HIDDEN] });

    expect(keys(state)).toStrictEqual(['post:k']);
    expect(bufferFor(state, FILTER_HOME_ID).labels).toStrictEqual(
      bufferFor(filterDesk({ statuses: [KEPT] }), FILTER_HOME_ID).labels,
    );
  });

  it('takes its notification with it', () => {
    const state = appReducer(filterDesk(), {
      type: 'notifications',
      windowId: FILTER_HOME_ID,
      notifications: [notification('n1', HIDDEN), notification('n2', KEPT)],
      where: 'newer',
    });

    expect(keys(state)).toStrictEqual(['notif:n2']);
  });

  it.each(['feed', 'feedLive'] as const)('stays out of a %s merge', (type) => {
    const items = [
      postItem(HIDDEN, SOURCE),
      notificationItem(notification('n', HIDDEN), SOURCE),
      postItem(KEPT, SOURCE),
    ];
    const state = appReducer(filterDesk(), {
      type,
      windowId: FILTER_HOME_ID,
      items,
      cursors: {},
    });

    expect(keys(state)).toStrictEqual(['post:k']);
  });

  it('is taken away when an edit starts matching, and an ordinary edit stays', () => {
    const state = filterDesk({ statuses: [KEPT] });
    const edited = appReducer(state, {
      type: 'statusUpdated',
      status: status('k', { content: 'edited' }),
    });
    const hidden = appReducer(state, {
      type: 'statusUpdated',
      status: serverFiltered('k', 'hide'),
    });

    expect(keys(edited)).toStrictEqual(['post:k']);
    expect(keys(hidden)).toStrictEqual([]);
  });

  it('leaves the other buffer actions alone', () => {
    const state = appReducer(filterDesk({ statuses: [KEPT] }), {
      type: 'select',
      windowId: FILTER_HOME_ID,
      key: 'post:k',
    });

    expect(bufferFor(state, FILTER_HOME_ID).selectedKey).toBe('post:k');
  });

  it('raises nothing when a notification about it is streamed', () => {
    const event = {
      kind: 'notification',
      stream: ['user'],
      notification: notification('n', HIDDEN),
    } as const;

    expect(streamActions(filterDesk(), FILTER_ACCOUNT.key, event)).toStrictEqual([]);
  });
});
