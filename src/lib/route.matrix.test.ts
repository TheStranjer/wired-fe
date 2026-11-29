/**
 * Tests for the Matrix hash routes (decision 4, WFE-375): every form parses
 * and formats back to the same hash, a room version 12 id has no server,
 * percent-encoded characters inside an id round-trip, a Matrix user id is told
 * from the fedi `#/@user@host` by its colon, and anything that is not an
 * identifier is no Matrix route.
 */
import { describe, expect, it } from 'vitest';

import { type Route, formatRoute, isMatrixRoute, parseRoute } from './route';

/** Every Matrix form, the hash that spells it and the route it parses to. */
const FORMS: readonly (readonly [string, Route])[] = [
  ['#/#lain:wired.example', { kind: 'matrixAlias', value: '#lain:wired.example' }],
  ['#/!abc:wired.example', { kind: 'matrixRoom', value: '!abc:wired.example' }],
  ['#/!opaqueV12', { kind: 'matrixRoom', value: '!opaqueV12' }],
  [
    '#/!abc:wired.example/$event1',
    { kind: 'matrixRoom', value: '!abc:wired.example', event: '$event1' },
  ],
  ['#/!opaqueV12/$event1', { kind: 'matrixRoom', value: '!opaqueV12', event: '$event1' }],
  ['#/@lain:wired.example', { kind: 'matrixUser', value: '@lain:wired.example' }],
  ['#/@lain:wired.example:8448', { kind: 'matrixUser', value: '@lain:wired.example:8448' }],
];

/** Ids with characters that need percent-encoding, the hash spelling them and the route. */
const ENCODED: readonly (readonly [string, Route])[] = [
  ['#/!a%2Fb:srv', { kind: 'matrixRoom', value: '!a/b:srv' }],
  ['#/!a%20b:srv/$e%2Bf%2F', { kind: 'matrixRoom', value: '!a b:srv', event: '$e+f/' }],
  ['#/#caf%C3%A9:srv', { kind: 'matrixAlias', value: '#café:srv' }],
  ['#/@a%23b:srv', { kind: 'matrixUser', value: '@a#b:srv' }],
  ['#/!a%40b:srv', { kind: 'matrixRoom', value: '!a@b:srv' }],
];

describe('parseRoute with a Matrix route', () => {
  it.each([...FORMS, ...ENCODED])('parses %s', (hash, route) => {
    expect(parseRoute(hash)).toStrictEqual(route);
  });

  it('reads an escaped colon, sigil and slash the way their characters read', () => {
    expect(parseRoute('#/!abc%3Awired.example')).toStrictEqual({
      kind: 'matrixRoom',
      value: '!abc:wired.example',
    });
    expect(parseRoute('#/%40lain%3Awired.example')).toStrictEqual({
      kind: 'matrixUser',
      value: '@lain:wired.example',
    });
    expect(parseRoute('#/%21abc:srv/%24e')).toStrictEqual({
      kind: 'matrixRoom',
      value: '!abc:srv',
      event: '$e',
    });
  });

  it('tells a Matrix user from a fedi account by the colon and the second @', () => {
    expect(parseRoute('#/@lain@wired.example')).toStrictEqual({
      kind: 'acct',
      value: 'lain@wired.example',
    });
    expect(parseRoute('#/@lain@wired.example:8443')).toStrictEqual({
      kind: 'acct',
      value: 'lain@wired.example:8443',
    });
    expect(parseRoute('#/@lain')).toStrictEqual({ kind: 'acct', value: 'lain' });
    expect(parseRoute('#/@lain:wired.example')).toStrictEqual({
      kind: 'matrixUser',
      value: '@lain:wired.example',
    });
  });

  it.each([
    '#/!',
    '#/!:srv',
    '#/!abc:srv/',
    '#/!abc:srv/event1',
    '#/!abc:srv/$',
    '#/!abc:srv/$e/extra',
    '#/#lain',
    '#/#:srv',
    '#/#lain:srv/$e',
    '#/@lain:srv/$e',
    '#/!a%E0%A4%A:srv',
    '#/!a:srv/$%E0%A4%A',
  ])('is no route: %j', (hash) => {
    expect(parseRoute(hash)).toBeNull();
  });
});

describe('formatRoute with a Matrix route', () => {
  it.each([...FORMS, ...ENCODED])('spells %s', (hash, route) => {
    expect(formatRoute(route)).toBe(hash);
  });

  it.each([...FORMS, ...ENCODED])('round-trips %s', (_hash, route) => {
    expect(parseRoute(formatRoute(route))).toStrictEqual(route);
  });

  it('writes the colon of the server as it is and escapes the rest', () => {
    expect(formatRoute({ kind: 'matrixRoom', value: '!a/b#c:srv' })).toBe('#/!a%2Fb%23c:srv');
  });
});

describe(isMatrixRoute, () => {
  it('is true for the three Matrix kinds and false for the fedi ones', () => {
    expect(isMatrixRoute({ kind: 'matrixAlias', value: '#a:b' })).toBe(true);
    expect(isMatrixRoute({ kind: 'matrixRoom', value: '!a:b' })).toBe(true);
    expect(isMatrixRoute({ kind: 'matrixUser', value: '@a:b' })).toBe(true);
    expect(isMatrixRoute({ kind: 'acct', value: 'a' })).toBe(false);
    expect(isMatrixRoute({ kind: 'notice', value: 'a' })).toBe(false);
  });
});
