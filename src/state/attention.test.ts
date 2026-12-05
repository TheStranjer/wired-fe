/**
 * Tests for what counts as new (decision 21): nothing while attended, a divider
 * while unattended, a count below a reader who scrolled up, and the jump. Own
 * posts, edits, deletes and older pages never count.
 */
import { describe, expect, it } from 'vitest';

import type { AppState } from './appState';
import { belowMark, dividerMark } from './bufferFresh';
import { postItem } from './feedItem';
import { statusesAction } from './pageActions';
import { appReducer } from './reducer';
import { bufferFor } from './selectors';
import { A_HOME, C_LOCAL, post } from '../test/feedItems';
import { feedState, feedWindowId } from '../test/feedWindow';
import { notification, status } from '../test/fixtures';
import {
  BACK,
  HOME_ID,
  LEFT,
  READER,
  SCROLLED_UP,
  after,
  arriving,
  freshDesk,
} from '../test/freshDesk';
import { STATUS_WINDOW_ID } from '../windows/model';

/** The divider and the button's count of window {@link id}. */
function marks(state: AppState, id = HOME_ID) {
  const buffer = bufferFor(state, id);
  return { divider: dividerMark(buffer), below: belowMark(buffer) };
}

const NOTHING = { divider: null, below: null };

describe('arrivals while attended', () => {
  it('give no divider and no count', () => {
    const next = after(freshDesk(), arriving('b', 'a'));

    expect(marks(next)).toStrictEqual(NOTHING);
  });
});

describe('arrivals while unattended at the bottom', () => {
  it('put a divider before the first new item, and the count grows', () => {
    const first = after(freshDesk(), LEFT, arriving('a'));
    const next = after(first, arriving('b'));

    expect(marks(first).divider).toStrictEqual({ key: 'post:a', count: 1 });
    expect(marks(next)).toStrictEqual({ divider: { key: 'post:a', count: 2 }, below: null });
  });

  it('lose the divider when the tab comes back', () => {
    const next = after(freshDesk(), LEFT, arriving('a'), BACK);

    expect(marks(next)).toStrictEqual(NOTHING);
  });

  it('lose the divider when the pane is focused again', () => {
    const elsewhere = after(freshDesk(), {
      type: 'layout',
      action: { type: 'split', dir: 'row', windowId: STATUS_WINDOW_ID },
    });
    const arrived = after(elsewhere, arriving('a'));
    const back = after(arrived, {
      type: 'windows',
      action: { type: 'activate', id: HOME_ID },
    });

    expect(marks(arrived).divider).toStrictEqual({ key: 'post:a', count: 1 });
    expect(marks(back)).toStrictEqual(NOTHING);
  });

  it('count notifications too, but never client messages', () => {
    const next = after(
      freshDesk(),
      LEFT,
      { type: 'print', windowId: HOME_ID, date: new Date(0), level: 'info', text: 'hi' },
      {
        type: 'notifications',
        windowId: HOME_ID,
        notifications: [notification('n', null)],
        where: 'newer',
      },
    );

    expect(marks(next).divider).toStrictEqual({ key: 'notif:n', count: 1 });
  });
});

describe('a reader who scrolled up', () => {
  it('gets a count and no divider while attended', () => {
    const next = after(freshDesk(), SCROLLED_UP, arriving('b', 'a'));

    expect(marks(next)).toStrictEqual({ divider: null, below: { key: 'post:a', count: 2 } });
  });

  it('gets both while unattended, the count only for what came since they scrolled', () => {
    const next = after(freshDesk(), LEFT, arriving('a'), SCROLLED_UP, arriving('b'));

    expect(marks(next)).toStrictEqual({
      divider: { key: 'post:a', count: 2 },
      below: { key: 'post:b', count: 1 },
    });
  });

  it('loses the count at the bottom', () => {
    const next = after(freshDesk(), SCROLLED_UP, arriving('a'), {
      type: 'readerAway',
      windowId: HOME_ID,
      away: false,
    });

    expect(marks(next)).toStrictEqual(NOTHING);
  });

  it('loses the count to a jump, which names its target, and counts again after', () => {
    const jump = { type: 'jumpNew', windowId: HOME_ID } as const;
    const jumped = after(freshDesk(), SCROLLED_UP, arriving('a'), jump);
    const again = after(jumped, arriving('b'), jump);

    expect(marks(jumped)).toStrictEqual(NOTHING);
    expect(bufferFor(jumped, HOME_ID).fresh?.jump).toStrictEqual({ key: 'post:a', seq: 1 });
    expect(bufferFor(again, HOME_ID).fresh?.jump).toStrictEqual({ key: 'post:b', seq: 2 });
  });
});

describe('what never counts', () => {
  const away = after(freshDesk(), LEFT, SCROLLED_UP);

  it("is the window account's own post", () => {
    const own = { ...READER, handle: 'LAIN@wired.example' };
    const next = after(freshDesk(own), LEFT, arriving('a'));

    expect(marks(next)).toStrictEqual(NOTHING);
  });

  it('is an edit, a delete or an older page', () => {
    const next = after(
      away,
      { type: 'statusUpdated', status: status('old', { content: '<p>edited</p>' }) },
      statusesAction(HOME_ID, [status('older')], 'older'),
      { type: 'statusDeleted', id: 'old' },
    );

    expect(marks(next)).toStrictEqual(NOTHING);
  });

  it('is a new post once deleted', () => {
    const next = after(away, arriving('a'), { type: 'statusDeleted', id: 'a' });

    expect(marks(next)).toStrictEqual(NOTHING);
  });

  it('is the first page', () => {
    const loading = after(away, { type: 'load', windowId: HOME_ID, load: 'loading' });

    expect(marks(after(loading, arriving('a')))).toStrictEqual(NOTHING);
  });
});

describe('a feed window', () => {
  const WINDOW = feedWindowId('f1');
  const opened = after(
    feedState([{ id: 'f1', name: 'main', sources: [A_HOME] }]),
    { type: 'load', windowId: WINDOW, load: 'loaded' },
    LEFT,
  );

  it('counts what a source streams', () => {
    // The second source's account is not signed in.
    const items = [post('1', 1, A_HOME), post('2', 2, C_LOCAL)];
    const next = after(opened, { type: 'feedLive', windowId: WINDOW, items });

    expect(marks(next, WINDOW).divider?.count).toBe(2);
  });

  it('leaves out a post any signed-in account wrote', () => {
    const own = { ...READER, handle: 'lain@wired.example' };
    const signed = after(opened, { type: 'accounts', accounts: [own], activeKey: own.key });
    const item = postItem(status('1'), { accountKey: own.key, source: 'home' });
    const next = after(signed, { type: 'feedLive', windowId: WINDOW, items: [item] });

    expect(marks(next, WINDOW)).toStrictEqual(NOTHING);
  });
});

describe('actions with nothing to change', () => {
  it('hand back the same state', () => {
    const state = freshDesk();

    expect(appReducer(state, BACK)).toBe(state);
    expect(appReducer(state, { type: 'jumpNew', windowId: HOME_ID })).toBe(state);
    expect(appReducer(state, { type: 'jumpNew', windowId: 'gone' })).toBe(state);
    expect(appReducer(state, { type: 'readerAway', windowId: HOME_ID, away: false })).toBe(state);
  });

  it('take no post for the reader’s own in a window whose account is gone', () => {
    const signedOut = { ...freshDesk(), accounts: [], tabAttended: false };

    expect(marks(after(signedOut, arriving('a'))).divider?.count).toBe(1);
  });

  it('leave an empty desktop alone', () => {
    const empty = after(freshDesk(), { type: 'layout', action: { type: 'closePane' } });

    expect(appReducer(empty, LEFT).tabAttended).toBe(false);
  });
});
