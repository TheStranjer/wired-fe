/** Tests for room name, topic, avatar and address changes as state lines. */
import { describe, expect, it } from 'vitest';

import { ME, roster, stateEvent } from './lineFixtures';
import { toStateLine } from './toStateLine';

const MEMBERS = roster({ [ME]: 'Lain' });

/** The text of the line `type` with `content` makes, or null when it makes none. */
function textOf(
  type: string,
  content: Record<string, unknown>,
  prev?: Record<string, unknown>,
): string | null {
  return toStateLine(stateEvent(type, content), prev, MEMBERS)?.text ?? null;
}

describe('state lines: name', () => {
  it('reads a name set, changed and removed', () => {
    expect(textOf('m.room.name', { name: 'Wired' })).toBe('* Lain set the room name to "Wired"');
    expect(textOf('m.room.name', { name: 'Navi' }, { name: 'Wired' })).toBe(
      '* Lain changed the room name to "Navi"',
    );
    expect(textOf('m.room.name', {}, { name: 'Wired' })).toBe('* Lain removed the room name');
  });

  it('says nothing when the name is the same or still missing', () => {
    expect(textOf('m.room.name', { name: 'Wired' }, { name: 'Wired' })).toBeNull();
    expect(textOf('m.room.name', { name: '' }, {})).toBeNull();
  });
});

describe('state lines: topic', () => {
  it('reads a topic set, changed and removed', () => {
    expect(textOf('m.room.topic', { topic: 'hi' })).toBe('* Lain set the topic to "hi"');
    expect(textOf('m.room.topic', { topic: 'yo' }, { topic: 'hi' })).toBe(
      '* Lain changed the topic to "yo"',
    );
    expect(textOf('m.room.topic', { topic: '' }, { topic: 'hi' })).toBe('* Lain removed the topic');
  });
});

describe('state lines: avatar', () => {
  it('reads an avatar set, changed and removed', () => {
    expect(textOf('m.room.avatar', { url: 'mxc://a/b' })).toBe('* Lain set the room avatar');
    expect(textOf('m.room.avatar', { url: 'mxc://a/c' }, { url: 'mxc://a/b' })).toBe(
      '* Lain changed the room avatar',
    );
    expect(textOf('m.room.avatar', {}, { url: 'mxc://a/b' })).toBe(
      '* Lain removed the room avatar',
    );
  });
});

describe('state lines: canonical alias', () => {
  it('reads the main address set, changed and removed', () => {
    expect(textOf('m.room.canonical_alias', { alias: '#a:x' })).toBe(
      '* Lain set the main address to #a:x',
    );
    expect(textOf('m.room.canonical_alias', { alias: '#b:x' }, { alias: '#a:x' })).toBe(
      '* Lain changed the main address to #b:x',
    );
    expect(textOf('m.room.canonical_alias', {}, { alias: '#a:x' })).toBe(
      '* Lain removed the main address',
    );
  });

  it('reads a change of the alternative addresses', () => {
    expect(
      textOf('m.room.canonical_alias', { alias: '#a:x', alt_aliases: ['#b:x'] }, { alias: '#a:x' }),
    ).toBe('* Lain changed the alternative addresses');
  });

  it('ignores alternative addresses that are not text, and says nothing when nothing changed', () => {
    expect(
      textOf(
        'm.room.canonical_alias',
        { alias: '#a:x', alt_aliases: ['#b:x', 5] },
        { alias: '#a:x', alt_aliases: ['#b:x'] },
      ),
    ).toBeNull();
    expect(
      textOf('m.room.canonical_alias', { alias: '#a:x', alt_aliases: 'nope' }, { alias: '#a:x' }),
    ).toBeNull();
  });
});
