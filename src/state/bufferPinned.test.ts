/**
 * Tests for the pinned footer of a buffer: where it sits, what joins above it,
 * and that a post is shown once. Also an already-open window placed again
 * takes the tab asked for.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import { appendSystem, type Buffer, EMPTY_BUFFER } from './buffer';
import { addStatuses } from './bufferPosts';
import { appReducer } from './reducer';
import { status, TEST_DATE } from '../test/fixtures';
import { windowId, type WindowRef } from '../windows/model';

const NOTE = { date: new Date(TEST_DATE), level: 'info', text: 'note' } as const;

/** The footer holding posts `p2` and `p1`, API order. */
const FOOTER = addStatuses(EMPTY_BUFFER, [status('p2'), status('p1')], 'pinned');

/** The keys of the buffer's lines, top to bottom. */
function keys(buffer: Buffer): readonly string[] {
  return buffer.lines.map((line) => line.key);
}

describe('the pinned footer', () => {
  it('is marked filled, even when nothing is pinned', () => {
    const none = addStatuses(EMPTY_BUFFER, [], 'pinned');

    expect(none.pinsLoaded).toBe(true);
    expect(none.lines).toStrictEqual([]);
  });

  it('stays below newer and older pages and client messages, showing each post once', () => {
    const first = addStatuses(FOOTER, [status('3'), status('p2'), status('2')], 'newer');
    const older = addStatuses(first, [status('1')], 'older');
    const noted = appendSystem(addStatuses(older, [status('4')], 'newer'), NOTE, 1);

    expect(keys(noted)).toStrictEqual([
      'post:1',
      'post:2',
      'post:3',
      'post:4',
      'sys:1',
      'post:p1',
      'post:p2',
    ]);
  });
});

describe('placing an open profile window again', () => {
  const ref: WindowRef = { kind: 'profile', accountKey: null, target: '9' };

  it('gives it the tab asked for', () => {
    const open = { type: 'open', ref, title: '@nine' } as const;
    const opened = appReducer(initialAppState(), { type: 'windows', action: open });

    const placed = appReducer(opened, {
      type: 'openPlaced',
      action: { ...open, tab: 'media' },
      placement: 'hidden',
    });

    expect(placed.windows.windows.find((win) => win.id === windowId(ref))?.tab).toBe('media');
  });
});
