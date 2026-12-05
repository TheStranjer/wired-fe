/**
 * Tests for the steps of a search for a place (decision 22).
 */
import { describe, expect, it } from 'vitest';

import { EMPTY_BUFFER, type Buffer } from './buffer';
import { entriesLook, type Goal, isJump, nextMove, searchFor, startedSearch } from './placeSearch';

const OWN: Goal<string | undefined> = { own: '30' };
const JUMP = { place: '30', accountKey: 'a', catchUp: true };
const LOADED: Buffer = { ...EMPTY_BUFFER, load: 'loaded' };

/** What is looked through: `buffer` holding the ids `ids`, for the place of `goal`. */
function look(
  goal: Goal<string | undefined>,
  ids: readonly string[],
  { buffer = LOADED, exhausted = false } = {},
) {
  const place = isJump(goal) ? goal.place : goal.own;
  return entriesLook(buffer, { ids, mark: 'page', exhausted }, place);
}

/** The first move towards `goal`; the arguments are those of {@link look}. */
function move(...[goal, ids, options]: Parameters<typeof look>) {
  return nextMove(look(goal, ids, options), goal, startedSearch(goal));
}

describe(searchFor, () => {
  it('has nothing to do without a goal', () => {
    expect(searchFor(null, startedSearch(null), false)).toBeNull();
  });

  it('starts afresh for a new goal, but not on a restored window’s own place', () => {
    expect(searchFor(OWN, startedSearch(null), false)).toStrictEqual(startedSearch(OWN));
    expect(searchFor(OWN, startedSearch(null), true)).toBeNull();
    expect(searchFor(JUMP, startedSearch(null), true)).toStrictEqual(startedSearch(JUMP));
  });

  it('goes on with a search until it is done', () => {
    const held = startedSearch(OWN);

    expect(searchFor(OWN, held, true)).toBe(held);
    expect(searchFor(OWN, { ...held, done: true }, false)).toBeNull();
  });
});

describe(nextMove, () => {
  it('waits for the window to fill', () => {
    expect(move(OWN, [], { buffer: EMPTY_BUFFER })).toStrictEqual({ kind: 'wait' });
  });

  it('waits for the catch-up it asked for', () => {
    const progress = { ...startedSearch(JUMP), behind: LOADED.lines };

    expect(nextMove(look(JUMP, []), JUMP, progress)).toStrictEqual({ kind: 'wait' });
  });

  it.each([[['20']], [[]]])('catches up a jump past the lines %s', (ids) => {
    expect(move(JUMP, ids)).toMatchObject({ kind: 'catchUp' });
  });

  it.each([
    ['a window’s own place', OWN],
    ['a jump into a window not yet filled', { ...JUMP, catchUp: false }],
  ])('does not catch up for %s', (_name, goal) => {
    expect(move(goal, ['20'])).toMatchObject({ kind: 'finish', step: { id: '20' } });
  });

  it('stays when the window failed to load', () => {
    const buffer: Buffer = { ...EMPTY_BUFFER, load: 'error' };

    expect(move(JUMP, ['20'], { buffer })).toMatchObject({
      kind: 'finish',
      step: { kind: 'stay' },
    });
  });

  it('stays with no place, and in an empty window with no older page', () => {
    expect(move({ own: undefined }, ['20'])).toMatchObject({
      step: { kind: 'stay' },
    });
    expect(move(OWN, [], { exhausted: true })).toMatchObject({ step: { kind: 'stay' } });
  });

  it('pages older, and gives up with nothing older to ask for', () => {
    expect(move(OWN, ['40'])).toMatchObject({ kind: 'older', progress: { pages: 1 } });
    expect(move(OWN, ['40'], { exhausted: true })).toMatchObject({ step: { kind: 'giveUp' } });
  });
});
