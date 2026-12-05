/**
 * Tests for the pure grouping of notification lines (decision 15): what groups,
 * where a group stands and what stays a plain line.
 */
import { describe, expect, it } from 'vitest';

import { EMPTY_BUFFER, type LineData } from './buffer';
import { addNotifications } from './bufferNotifications';
import { groupNotifications } from './notificationGroups';
import type { Notification } from '../api/schemas/notification';
import { status } from '../test/fixtures';
import { from } from '../test/groupNotes';

/** The lines a buffer holds after `notes` arrive one at a time, oldest first. */
function linesOf(...notes: readonly Notification[]): readonly LineData[] {
  return notes.reduce((buffer, one) => addNotifications(buffer, [one], 'newer'), EMPTY_BUFFER)
    .lines;
}

/** Each item as its line key, or its members' keys newest first in brackets. */
function shape(lines: readonly LineData[]): readonly string[] {
  return groupNotifications(lines).map((item) =>
    item.kind === 'group' ? `[${item.lines.map((line) => line.key).join(' ')}]` : item.key,
  );
}

describe(groupNotifications, () => {
  it.each(['favourite', 'reblog'])('groups %s of one post, adjacent or not', (type) => {
    const lines = linesOf(from('a', type), from('m', 'mention'), from('b', type));

    expect(shape(lines)).toStrictEqual(['notif:n-m', '[notif:n-b notif:n-a]']);
  });

  it('keeps different posts and different kinds apart', () => {
    const lines = linesOf(
      from('a'),
      from('b', 'favourite', { status: status('other') }),
      from('c', 'reblog'),
    );

    expect(shape(lines)).toStrictEqual(['notif:n-a', 'notif:n-b', 'notif:n-c']);
  });

  it('splits reactions by emoji', () => {
    const lines = linesOf(
      from('a', 'reaction', { emoji: '🔥' }),
      from('b', 'reaction', { emoji: '👀' }),
      from('c', 'reaction', { emoji: '🔥' }),
    );

    expect(shape(lines)).toStrictEqual(['notif:n-b', '[notif:n-c notif:n-a]']);
  });

  it('never groups other kinds, or a notification with no post', () => {
    const lines = linesOf(
      from('a', 'mention'),
      from('b', 'mention'),
      from('c', 'follow', { status: null }),
      from('d', 'follow', { status: null }),
      from('e', 'favourite', { status: null }),
      from('f', 'favourite', { status: null }),
    );

    expect(shape(lines)).toHaveLength(6);
  });

  it('keeps the lines of two accounts apart', () => {
    const mine = linesOf(from('a'), from('b'));
    const theirs = mine.map((line) =>
      line.kind === 'notification' ? { ...line, accountKey: line.key } : line,
    );

    expect(shape(theirs)).toStrictEqual(['notif:n-a', 'notif:n-b']);
  });

  it('leaves client messages where they are', () => {
    const said: LineData = {
      kind: 'system',
      key: 'sys:1',
      date: new Date(0),
      level: 'info',
      text: 'hi',
    };

    expect(shape([...linesOf(from('a')), said, ...linesOf(from('b'))])).toStrictEqual([
      'sys:1',
      '[notif:n-b notif:n-a]',
    ]);
  });

  it('moves a group to where a streamed member joins, under the same key', () => {
    const before = linesOf(from('a'), from('b'), from('m', 'mention'));
    const after = linesOf(from('a'), from('b'), from('m', 'mention'), from('c'));
    const [first] = groupNotifications(before);
    const last = groupNotifications(after).at(-1);

    expect(shape(before)).toStrictEqual(['[notif:n-b notif:n-a]', 'notif:n-m']);
    expect(shape(after)).toStrictEqual(['notif:n-m', '[notif:n-c notif:n-b notif:n-a]']);
    expect(last).toMatchObject({ key: first?.key, did: 'favourite', statusId: 'q' });
    expect(last).toMatchObject({ newest: { key: 'notif:n-c' } });
  });
});
