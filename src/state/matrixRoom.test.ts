import { describe, expect, it } from 'vitest';

import {
  applyStateEvents,
  createMatrixRoom,
  stateContent,
  stateEvent,
  stringField,
  withSummary,
} from './matrixRoom';
import { stateOf } from '../test/matrixRoom';

describe(applyStateEvents, () => {
  it('returns a new room and leaves the old one as it was', () => {
    const room = createMatrixRoom('!a:example.org');

    const next = applyStateEvents(room, [stateOf('m.room.name', { name: 'Lobby' })]);

    expect(next).not.toBe(room);
    expect(room.stateEvents.size).toBe(0);
    expect(stateContent(next, 'm.room.name')).toStrictEqual({ name: 'Lobby' });
  });

  it('lets a later event replace an earlier one of the same type and key', () => {
    const room = applyStateEvents(createMatrixRoom('!a:example.org'), [
      stateOf('m.room.name', { name: 'One' }),
      stateOf('m.room.name', { name: 'Two' }),
    ]);

    expect(stateContent(room, 'm.room.name')).toStrictEqual({ name: 'Two' });
  });

  it('keeps events of one type apart by state key and keeps what earlier calls added', () => {
    const first = applyStateEvents(createMatrixRoom('!a:example.org'), [
      stateOf('m.room.member', { membership: 'join' }, '@a:example.org'),
    ]);
    const second = applyStateEvents(first, [
      stateOf('m.room.member', { membership: 'join' }, '@b:example.org'),
    ]);

    expect(stateEvent(second, 'm.room.member', '@a:example.org')?.stateKey).toBe('@a:example.org');
    expect(stateEvent(second, 'm.room.member', '@b:example.org')?.stateKey).toBe('@b:example.org');
    expect(first.stateEvents.get('m.room.member')?.size).toBe(1);
  });

  it('skips an event that has no state key', () => {
    const room = applyStateEvents(createMatrixRoom('!a:example.org'), [
      { type: 'm.room.message', sender: '@a:example.org', content: { body: 'hi' } },
    ]);

    expect(room.stateEvents.size).toBe(0);
  });
});

describe('reading state', () => {
  it('finds nothing for a type or key the room lacks', () => {
    const room = createMatrixRoom('!a:example.org');

    expect(stateEvent(room, 'm.room.name')).toBeUndefined();
    expect(stateContent(room, 'm.room.name')).toBeUndefined();
  });

  it('reads a string field only when it is one', () => {
    expect(stringField({ a: 'x', b: 1 }, 'a')).toBe('x');
    expect(stringField({ a: 'x', b: 1 }, 'b')).toBeUndefined();
    expect(stringField(undefined, 'a')).toBeUndefined();
  });
});

describe(withSummary, () => {
  it('replaces the parts given and keeps the rest', () => {
    const room = withSummary(createMatrixRoom('!a:example.org'), { heroes: ['@a:example.org'] });
    const next = withSummary(room, { joinedMemberCount: 3 });

    expect(next.summary).toStrictEqual({
      heroes: ['@a:example.org'],
      joinedMemberCount: 3,
      invitedMemberCount: undefined,
    });
    expect(room.summary.joinedMemberCount).toBeUndefined();
  });
});
