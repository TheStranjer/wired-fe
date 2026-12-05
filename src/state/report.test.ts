/**
 * Tests for the report dialog's state: the open and close action, and the
 * posts a report offers from the active window's buffer.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { appReducer } from './reducer';
import { type ReportRequest, reportPosts } from './report';
import type { Status } from '../api/schemas/status';
import { status, TEST_DATE } from '../test/fixtures';
import { FOREIGN_WIRE, homeContext, ORIGIN } from '../test/homeWindow';
import { STATUS_WINDOW_ID } from '../windows/model';

const URL_OF_AUTHOR = FOREIGN_WIRE.url;

/** A post by the reported author. */
function theirs(id: string, extras: Record<string, unknown> = {}): Status {
  return status(id, { account: FOREIGN_WIRE, created_at: TEST_DATE, ...extras });
}

describe('the report action', () => {
  it('opens and closes the dialog, keeping the state when nothing changes', () => {
    const state = initialAppState();
    const request: ReportRequest = {
      windowId: STATUS_WINDOW_ID,
      accountKey: null,
      account: theirs('1').account,
      posts: [],
      comment: '',
    };

    const opened = appReducer(state, { type: 'report', request });

    expect(opened.report).toBe(request);
    expect(appReducer(opened, { type: 'report', request })).toBe(opened);
    expect(appReducer(opened, { type: 'report', request: null }).report).toBeNull();
  });
});

describe(reportPosts, () => {
  it('puts the reported post first and ticked, then the author’s others unticked', () => {
    const reported = theirs('b');
    const boosted = status('boost', { reblog: theirs('c') });
    const { state } = homeContext([boosted, status('own'), reported, theirs('a')]);

    const posts = reportPosts(state, URL_OF_AUTHOR, { status: reported, origin: ORIGIN });

    expect(posts.map((post) => [post.status.id, post.checked, post.origin])).toStrictEqual([
      ['b', true, ORIGIN],
      ['c', false, ORIGIN],
      ['a', false, ORIGIN],
    ]);
  });

  it('offers at most 20 other posts, the newest ones', () => {
    const many = Array.from({ length: 25 }, (_, index) => theirs(`p${String(index)}`));
    const { state } = homeContext(many);

    const posts = reportPosts(state, URL_OF_AUTHOR, null);

    expect(posts).toHaveLength(20);
    expect(posts[0]?.status.id).toBe('p0');
    expect(posts.every((post) => !post.checked)).toBe(true);
  });

  it('skips client messages, and lists lines of no known account without an origin', () => {
    const printed = appReducer(initialAppState(), {
      type: 'print',
      windowId: null,
      date: new Date(TEST_DATE),
      level: 'info',
      text: 'hello',
    });
    const state = appReducer(printed, {
      type: 'statuses',
      windowId: STATUS_WINDOW_ID,
      statuses: [theirs('a')],
      where: 'newer',
    });

    const posts = reportPosts(state, URL_OF_AUTHOR, null);

    expect(posts.map((post) => [post.status.id, post.origin])).toStrictEqual([['a', '']]);
  });
});
