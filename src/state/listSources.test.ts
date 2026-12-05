/**
 * Tests for the `list:<id>` feed source and the list window in the pure state:
 * parsing, desk snapshots old and new, and which streaming frames reach a list
 * window and a feed reading a list.
 */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { DeskSnapshotSchema } from './deskSchema';
import { toSnapshot } from './deskSnapshot';
import { isFeedSource } from './feeds';
import { parseSource } from './feedSource';
import { streamActions } from './streamActions';
import { streamFamilies, updateTargets } from './streamTargets';
import type { StreamEvent } from '../api/streaming';
import { builtDesk } from '../test/deskFixtures';
import { A_ACCOUNT, feedState, feedWindowId } from '../test/feedWindow';
import { status } from '../test/fixtures';
import type { WindowState } from '../windows/model';

/** A window of {@link kind} on {@link target}. */
function win(kind: 'list' | 'lists', target: string | null): WindowState {
  return {
    id: `${kind}:${String(target)}`,
    ref: { kind, accountKey: 'k', target },
    title: kind,
    unread: 0,
    highlight: false,
    display: {},
  };
}

/** A post arriving on {@link stream}. */
function arriving(stream: readonly string[]): StreamEvent {
  return { kind: 'update', stream, status: status('p1') };
}

describe('the list feed source', () => {
  it('is `list:` and an id without `#` or spaces', () => {
    expect(['list:7', 'list:', 'list:#7', 'list:a b'].map(isFeedSource)).toStrictEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  it('is read for one account, never for every account', () => {
    const accounts = [{ key: 'k', handle: 'me@w.example' }];

    expect(parseSource('@me@w.example:list:7', accounts)).toStrictEqual({
      ok: true,
      value: [{ accountKey: 'k', source: 'list:7' }],
    });
    expect(parseSource('*:list:7', accounts)).toStrictEqual({
      ok: false,
      error: 'A list belongs to one account, so name it: @me@host:list:7',
    });
  });
});

describe('desk snapshots', () => {
  const snapshot = toSnapshot(builtDesk(), 7);

  it('still read a desk saved before there were lists', () => {
    expect(v.safeParse(DeskSnapshotSchema, snapshot).success).toBe(true);
  });

  it.each([
    ['list', '7'],
    ['lists', null],
  ] as const)('keep a %s window', (kind, target) => {
    const saved = {
      id: kind,
      title: kind,
      ref: { kind, accountKey: 'k', target },
      display: {},
    };

    const parsed = v.parse(DeskSnapshotSchema, { ...snapshot, windows: [saved] });

    expect(parsed.windows).toStrictEqual([saved]);
  });
});

describe('list frames', () => {
  it('name their list as a pair or a prefixed element', () => {
    expect(streamFamilies(['list', '7']).lists).toStrictEqual(['7']);
    expect(streamFamilies(['list:8']).lists).toStrictEqual(['8']);
    expect(streamFamilies(['list']).lists).toStrictEqual([]);
  });

  it('reach the window of that list alone', () => {
    const windows = [win('list', '7'), win('list', '8'), win('lists', null)];
    const update = { status: status('p1'), stream: ['list', '7'], origin: 'https://w.example' };

    expect(updateTargets(windows, 'k', update).map((one) => one.id)).toStrictEqual(['list:7']);
  });

  it('reach a feed that reads the list', () => {
    const state = feedState([
      { id: 'f1', name: 'f1', sources: [{ accountKey: A_ACCOUNT.key, source: 'list:7' }] },
    ]);

    const heard = streamActions(state, A_ACCOUNT.key, arriving(['list', '7']));
    const other = streamActions(state, A_ACCOUNT.key, arriving(['list', '8']));

    expect(heard).toMatchObject([{ type: 'feedLive', windowId: feedWindowId('f1') }]);
    expect(other.filter((action) => action.type === 'feedLive')).toStrictEqual([]);
  });
});
