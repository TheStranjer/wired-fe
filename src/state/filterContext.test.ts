/** Tests for the context a window gives each line, and whose filters apply (decision 15). */
import { describe, expect, it } from 'vitest';

import type { AppState } from './appState';
import { EMPTY_BUFFER } from './buffer';
import { postItem } from './feedItem';
import type { FeedSource } from './feeds';
import { isCollapsed, lineVerdict } from './filterContext';
import { appReducer } from './reducer';
import type { FilterContext } from '../api/schemas/filter';
import { FILTER_ACCOUNT, FILTER_HOME_ID, filterDesk, filterV1 } from '../test/filterDesk';
import { notification, status } from '../test/fixtures';
import { windowId, type WindowKind, type WindowRef } from '../windows/model';

const POST = status('p', { content: 'lain' });

/** One filter per context, each named after it. */
const FILTERS = (['home', 'notifications', 'public', 'thread', 'account'] as const).map((context) =>
  filterV1('lain', { id: context, context: [context] }),
);

/** The contexts in which the line is filtered: one probe per single-context filter. */
function contextsOf(state: AppState, id: string, lineKey: string): readonly FilterContext[] {
  return FILTERS.filter((filter) => {
    const probed = appReducer(state, {
      type: 'filters',
      accountKey: FILTER_ACCOUNT.key,
      filters: [filter],
    });
    return lineVerdict(probed, id, { lineKey, status: POST }) !== null;
  }).flatMap((filter) => filter.context);
}

/** A ref of `kind` on the signed-in account. */
function refOf(kind: WindowKind): WindowRef {
  return { kind, accountKey: FILTER_ACCOUNT.key, target: 't' };
}

describe(lineVerdict, () => {
  it.each([
    ['home', ['home']],
    ['list', ['home']],
    ['dm', ['home']],
    ['notifications', ['notifications']],
    ['local', ['public']],
    ['federated', ['public']],
    ['hashtag', ['public']],
    ['thread', ['thread']],
    ['profile', ['account']],
    ['search', []],
  ] as const)('gives a %s window its context', (kind, expected) => {
    const ref = refOf(kind);
    const state = filterDesk({ ref, statuses: [POST] });

    expect(contextsOf(state, windowId(ref), 'post:p')).toStrictEqual(expected);
  });

  it.each([
    ['home', 'home'],
    ['dms', 'home'],
    ['mentions', 'notifications'],
    ['notifications', 'notifications'],
    ['local', 'public'],
    ['federated', 'public'],
    ['tag:lain', 'public'],
    ['list:7', 'home'],
  ] as const)('gives a feed line from %s the %s context', (source: FeedSource, expected) => {
    const ref: WindowRef = { kind: 'feed', accountKey: null, target: 'f' };
    const state = appReducer(filterDesk({ ref }), {
      type: 'feed',
      windowId: windowId(ref),
      items: [postItem(POST, { accountKey: FILTER_ACCOUNT.key, source })],
      cursors: {},
    });

    expect(contextsOf(state, windowId(ref), 'post:p')).toStrictEqual([expected]);
  });

  it('gives a feed line without its item, and a line of no window, no context', () => {
    const state = filterDesk({ statuses: [POST] });
    const line = { kind: 'post', key: 'post:p', status: POST, accountKey: null } as const;
    const buffers = new Map(state.buffers).set('ghost', { ...EMPTY_BUFFER, lines: [line] });
    const feed: WindowRef = { kind: 'feed', accountKey: null, target: 'f' };
    const bare = filterDesk({ ref: feed, statuses: [POST] });

    expect(contextsOf({ ...state, buffers }, 'ghost', 'post:p')).toStrictEqual([]);
    expect(contextsOf(state, FILTER_HOME_ID, 'post:gone')).toStrictEqual([]);
    expect(contextsOf(bare, windowId(feed), 'post:p')).toStrictEqual([]);
  });

  it('reads a notification line as notifications, wherever it is', () => {
    const state = appReducer(filterDesk(), {
      type: 'notifications',
      windowId: FILTER_HOME_ID,
      notifications: [notification('n', POST)],
      where: 'newer',
    });

    expect(contextsOf(state, FILTER_HOME_ID, 'notif:n')).toStrictEqual(['notifications']);
  });

  it('collapses a matched post until the reader opens it', () => {
    const state = filterDesk({ statuses: [POST], filters: [filterV1('lain')] });
    const verdict = lineVerdict(state, FILTER_HOME_ID, { lineKey: 'post:p', status: POST });
    const opened = appReducer(state, { type: 'toggleFiltered', key: POST.uri });
    const closed = appReducer(opened, { type: 'toggleFiltered', key: POST.uri });

    expect(isCollapsed(state, verdict, POST)).toBe(true);
    expect(isCollapsed(opened, verdict, POST)).toBe(false);
    expect(isCollapsed(closed, verdict, POST)).toBe(true);
    expect(isCollapsed(state, null, POST)).toBe(false);
  });

  it('has no verdict without filters for a window nobody owns', () => {
    const state = filterDesk();

    expect(lineVerdict(state, 'nowhere', { lineKey: 'x', status: POST, now: 0 })).toBeNull();
  });
});
