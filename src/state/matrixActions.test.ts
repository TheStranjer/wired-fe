/**
 * Tests for the `matrixMentions` action (WFE-381): the notifications of a sync
 * join the account's notifications window and every open feed with its
 * `notifications` source, as a fedi notification does; a window nobody opened,
 * a feed without that source and another account's windows hear nothing, and
 * a window nobody looks at is counted unread and highlighted.
 */
import { describe, expect, it } from 'vitest';

import { type AppState, coreReducer } from './appState';
import type { MatrixMentionsAction } from './matrixActions';
import { appReducer } from './reducer';
import { bufferFor } from './selectors';
import type { Notification } from '../api/schemas/notification';
import { A_ACCOUNT, B_ACCOUNT, feedState, feedWindowId, readLines } from '../test/feedWindow';
import { notification } from '../test/fixtures';
import { STATUS_WINDOW_ID, windowId } from '../windows/model';

const NOTES = windowId({ kind: 'notifications', accountKey: A_ACCOUNT.key, target: null });
const FEED = feedWindowId('f1');

/** A Matrix mention from bob, made at {@link at}. */
function mention(id: string, at: string): Notification {
  return {
    ...notification(`matrix:${id}`, null),
    type: 'matrix_mention',
    kind: 'matrix_mention',
    created_at: at,
    matrix: { roomId: '!r:x', roomName: 'The Wired', eventId: id, body: 'hi' },
  };
}

/** The action carrying {@link notes} for {@link accountKey}. */
function carrying(
  notes: readonly Notification[],
  accountKey = A_ACCOUNT.key,
): MatrixMentionsAction {
  return { type: 'matrixMentions', accountKey, notifications: notes };
}

/** Lain's feed over her notifications (and navi's mentions), her own notifications window, nothing on screen. */
function desk(sources: 'notifications' | 'home' = 'notifications', withWindow = true): AppState {
  const feeds = [
    {
      id: 'f1',
      name: 'main',
      sources: [
        { accountKey: A_ACCOUNT.key, source: sources },
        { accountKey: B_ACCOUNT.key, source: 'mentions' as const },
      ],
    },
  ];
  const base = feedState(feeds);
  const opened = withWindow
    ? coreReducer(base, {
        type: 'windows',
        action: {
          type: 'open',
          ref: { kind: 'notifications', accountKey: A_ACCOUNT.key, target: null },
          title: 'notifs',
        },
      })
    : base;
  return coreReducer(opened, {
    type: 'windows',
    action: { type: 'activate', id: STATUS_WINDOW_ID },
  });
}

/** A window's unread count and highlight. */
function marks(state: AppState, id: string): readonly [number, boolean] {
  const win = state.windows.windows.find((candidate) => candidate.id === id);
  return [win?.unread ?? -1, win?.highlight ?? false];
}

describe('mentions reaching the account notifications window', () => {
  it('puts them on its scrollback oldest first, counted unread and highlighted', () => {
    const next = appReducer(
      desk(),
      carrying([mention('$a', '2026-01-01T00:00:00Z'), mention('$b', '2026-01-02T00:00:00Z')]),
    );

    expect(readLines(bufferFor(next, NOTES))).toBe(
      `notification matrix:$a@${A_ACCOUNT.key} | notification matrix:$b@${A_ACCOUNT.key}`,
    );
    expect(marks(next, NOTES)).toStrictEqual([2, true]);
  });

  it('is heard once however often a message repeats', () => {
    const once = appReducer(desk(), carrying([mention('$a', '2026-01-01T00:00:00Z')]));
    const twice = appReducer(once, carrying([mention('$a', '2026-01-01T00:00:00Z')]));

    expect(marks(twice, NOTES)).toStrictEqual([1, true]);
    expect(bufferFor(twice, NOTES).lines).toHaveLength(1);
  });

  it('is not heard by the window of another account', () => {
    const next = appReducer(
      desk(),
      carrying([mention('$a', '2026-01-01T00:00:00Z')], B_ACCOUNT.key),
    );

    expect(bufferFor(next, NOTES).lines).toHaveLength(0);
  });
});

describe('mentions reaching a feed', () => {
  it('joins a feed that has the account notifications source', () => {
    const next = appReducer(desk(), carrying([mention('$a', '2026-01-01T00:00:00Z')]));

    expect(readLines(bufferFor(next, FEED))).toBe(`notification matrix:$a@${A_ACCOUNT.key}`);
    expect(marks(next, FEED)).toStrictEqual([1, true]);
  });

  it('skips a feed without that source, and works with no notifications window open', () => {
    const without = appReducer(desk('home'), carrying([mention('$a', '2026-01-01T00:00:00Z')]));
    const noWindow = appReducer(
      desk('notifications', false),
      carrying([mention('$a', '2026-01-01T00:00:00Z')]),
    );

    expect(bufferFor(without, FEED).lines).toHaveLength(0);
    expect(bufferFor(noWindow, FEED).lines).toHaveLength(1);
  });

  it('does not count as a fedi mention for the mentions source of another account', () => {
    const next = appReducer(
      desk(),
      carrying([mention('$a', '2026-01-01T00:00:00Z')], B_ACCOUNT.key),
    );

    expect(bufferFor(next, FEED).lines).toHaveLength(0);
  });
});
