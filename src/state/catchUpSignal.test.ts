/** Tests for which windows each catch-up signal concerns (decision 21). */
import { describe, expect, it } from 'vitest';

import { type CatchUpSignal, concernedSources, concerns, publishedAction } from './catchUpSignal';
import type { FeedSourceRef, Feeds } from './feeds';
import { type WindowKind, type WindowRef, type WindowState, windowId } from '../windows/model';

const ME = 'https://a.example#1';
const OTHER = 'https://b.example#2';
const ANON = 'anon:https://a.example';

const SOURCES: readonly FeedSourceRef[] = [
  { accountKey: ME, source: 'home' },
  { accountKey: ME, source: 'local' },
  { accountKey: OTHER, source: 'notifications' },
];
const FEEDS: Feeds = [{ id: 'f1', name: 'main', sources: SOURCES }];

const SIGNALS = {
  resumed: { kind: 'resumed', awayMs: 120_000 },
  online: { kind: 'online' },
  mine: { kind: 'streamReconnected', account: ME },
  theirs: { kind: 'streamReconnected', account: OTHER },
  posted: { kind: 'postPublished', account: ME },
  theyPosted: { kind: 'postPublished', account: OTHER },
} as const satisfies Record<string, CatchUpSignal>;

function windowOf(
  kind: WindowKind,
  accountKey: string | null,
  target: string | null = null,
): WindowState {
  const ref: WindowRef = { kind, accountKey, target };
  return { id: windowId(ref), ref, title: kind, unread: 0, highlight: false, display: {} };
}

/** The names of the signals that concern {@link win}. */
function concerning(win: WindowState): readonly string[] {
  return Object.entries(SIGNALS)
    .filter(([, signal]) => concerns(signal, win, FEEDS))
    .map(([name]) => name);
}

const EVERY = ['resumed', 'online'];

describe(concerns, () => {
  it.each([
    'local',
    'federated',
    'connected',
    'trending',
    'notifications',
    'thread',
    'hashtag',
    'profile',
    'dm',
    'listens',
    'bookmarks',
    'list',
  ] as const)('catches a %s window up on resume, network and its own stream', (kind) => {
    expect(concerning(windowOf(kind, ME))).toStrictEqual([...EVERY, 'mine']);
  });

  it('also catches a home window up on its own account’s post', () => {
    expect(concerning(windowOf('home', ME))).toStrictEqual([...EVERY, 'mine', 'posted']);
  });

  it.each([
    'status',
    'search',
    'composer',
    'feedEditor',
    'people',
    'media',
    'follows',
    'editProfile',
    'requests',
    'scheduled',
    'drafts',
    'scrobble',
    'filters',
    'engagement',
    'lists',
    'admin',
  ] as const)('never catches a %s window up', (kind) => {
    expect(concerning(windowOf(kind, ME))).toStrictEqual([]);
  });

  it('counts a feed for the accounts it reads, and a post for its home source only', () => {
    expect(concerning(windowOf('feed', null, 'f1'))).toStrictEqual([
      ...EVERY,
      'mine',
      'theirs',
      'posted',
    ]);
  });

  it.each(['gone', null])('gives a feed window of no feed (%s) no account signals', (target) => {
    expect(concerning(windowOf('feed', null, target))).toStrictEqual(EVERY);
  });

  it('gives a signed-out window no account signals', () => {
    const win = windowOf('home', ANON);

    expect(concerning(win)).toStrictEqual(EVERY);
    expect(concerns({ kind: 'streamReconnected', account: ANON }, win, FEEDS)).toBe(false);
  });
});

describe(concernedSources, () => {
  it.each([
    ['resumed', SOURCES],
    ['online', SOURCES],
    ['mine', SOURCES.slice(0, 2)],
    ['theirs', SOURCES.slice(2)],
    ['posted', SOURCES.slice(0, 1)],
    ['theyPosted', []],
  ] as const)('picks the sources %s asks for', (name, expected) => {
    expect(concernedSources(SIGNALS[name], SOURCES)).toStrictEqual(expected);
  });
});

describe(publishedAction, () => {
  it.each([
    [ME, ME],
    [null, ''],
  ])('reports a post of %s', (accountKey, account) => {
    expect(publishedAction(accountKey)).toStrictEqual({
      type: 'catchUpSignal',
      signal: { kind: 'postPublished', account },
    });
  });
});
