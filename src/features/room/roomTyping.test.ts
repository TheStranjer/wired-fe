/**
 * Tests for the typing line's words: one, two and three or more typers, the
 * reader left out, names as the room shows them.
 */
import { describe, expect, it } from 'vitest';

import { typerNames, typingText } from './roomTyping';
import { translate } from '../../i18n/translate';
import { applyMemberEvents, emptyMembers } from '../../state/matrixMembers';
import { type MatrixRoom, emptyRoom } from '../../state/matrixSyncRoom';

const ME = '@me:x';

/** A member event naming {@link userId} {@link name}. */
function named(userId: string, name: string): Parameters<typeof applyMemberEvents>[1][number] {
  return {
    type: 'm.room.member',
    state_key: userId,
    content: { membership: 'join', displayname: name },
  };
}

/** A room where {@link typing} types, with alice and bob named. */
function roomOf(...typing: readonly string[]): MatrixRoom {
  const members = applyMemberEvents(emptyMembers(), [
    named('@alice:x', 'alice'),
    named('@bob:x', 'bob'),
    named(ME, 'me'),
  ]);
  return { ...emptyRoom('!r:x'), members, typing };
}

/** The line for the typers of a room, in English. */
function lineFor(...typing: readonly string[]): string {
  return typingText(
    (key, values) => translate('en', key, values),
    typerNames(roomOf(...typing), ME),
  );
}

describe(typerNames, () => {
  it('names nobody for a room that is not synced', () => {
    expect(typerNames(null, ME)).toStrictEqual([]);
  });

  it('uses display names, leaves the reader out and lists each person once', () => {
    expect(typerNames(roomOf('@alice:x', ME, '@alice:x', '@carol:x'), ME)).toStrictEqual([
      'alice',
      '@carol:x',
    ]);
  });
});

describe(typingText, () => {
  it('says nothing for nobody', () => {
    expect(lineFor()).toBe('');
    expect(lineFor(ME)).toBe('');
  });

  it('names one typer', () => {
    expect(lineFor('@alice:x')).toBe('alice is typing…');
  });

  it('names two typers', () => {
    expect(lineFor('@alice:x', '@bob:x')).toBe('alice and bob are typing…');
  });

  it('says several people from three on', () => {
    expect(lineFor('@alice:x', '@bob:x', '@carol:x')).toBe('several people are typing…');
  });
});
