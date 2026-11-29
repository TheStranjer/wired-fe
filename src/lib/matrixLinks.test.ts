/**
 * Tests for the Matrix links (WFE-387): each form of matrix.to link and
 * `matrix:` URI is read into its kind, identifier and `via` servers, encoded
 * characters are decoded, anything else is no link, and the permalink written
 * back reads as the link it was made from.
 */
import { describe, expect, it } from 'vitest';

import { matrixLinkRoute, matrixToLink, parseMatrixLink } from './matrixLinks';

describe(parseMatrixLink, () => {
  it.each([
    ['https://matrix.to/#/#lain:wired.example', 'alias', '#lain:wired.example'],
    ['https://matrix.to/#/!room:wired.example', 'room', '!room:wired.example'],
    ['https://matrix.to/#/!opaque', 'room', '!opaque'],
    ['https://matrix.to/#/@lain:wired.example', 'user', '@lain:wired.example'],
    ['matrix:r/lain:wired.example', 'alias', '#lain:wired.example'],
    ['matrix:roomid/room:wired.example', 'room', '!room:wired.example'],
    ['matrix:u/lain:wired.example', 'user', '@lain:wired.example'],
  ] as const)('reads %s as a %s link', (url, kind, id) => {
    expect(parseMatrixLink(url)).toStrictEqual({ kind, id, via: [] });
  });

  it('reads an event of a room, in both forms', () => {
    const expected = {
      kind: 'event',
      id: '!room:wired.example',
      eventId: '$ev',
      via: [],
    };

    expect(parseMatrixLink('https://matrix.to/#/!room:wired.example/$ev')).toStrictEqual(expected);
    expect(parseMatrixLink('matrix:roomid/room:wired.example/e/ev')).toStrictEqual(expected);
  });

  it('reads an event of an alias', () => {
    expect(parseMatrixLink('https://matrix.to/#/#lain:wired.example/$ev')).toStrictEqual({
      kind: 'event',
      id: '#lain:wired.example',
      eventId: '$ev',
      via: [],
    });
    expect(parseMatrixLink('matrix:r/lain:wired.example/e/ev')).toStrictEqual({
      kind: 'event',
      id: '#lain:wired.example',
      eventId: '$ev',
      via: [],
    });
  });

  it('reads every via server, in order, from either query', () => {
    expect(
      parseMatrixLink('https://matrix.to/#/!room:a.example?via=a.example&via=b.example%3A8448'),
    ).toStrictEqual({ kind: 'room', id: '!room:a.example', via: ['a.example', 'b.example:8448'] });
    expect(
      parseMatrixLink('matrix:roomid/room:a.example/e/ev?via=a.example&action=join&via=c.example'),
    ).toStrictEqual({
      kind: 'event',
      id: '!room:a.example',
      eventId: '$ev',
      via: ['a.example', 'c.example'],
    });
  });

  it('leaves out an empty via', () => {
    expect(
      parseMatrixLink('https://matrix.to/#/!room:a.example?via=&via=b.example')?.via,
    ).toStrictEqual(['b.example']);
  });

  it('decodes percent-escapes in the identifiers', () => {
    expect(parseMatrixLink('https://matrix.to/#/%23lain%3Awired.example')).toStrictEqual({
      kind: 'alias',
      id: '#lain:wired.example',
      via: [],
    });
    expect(parseMatrixLink('https://matrix.to/#/!room%3Aa.example/%24a%2Fb%2Bc')).toStrictEqual({
      kind: 'event',
      id: '!room:a.example',
      eventId: '$a/b+c',
      via: [],
    });
    expect(parseMatrixLink('matrix:u/l%C3%A1in:wired.example')).toStrictEqual({
      kind: 'user',
      id: '@láin:wired.example',
      via: [],
    });
  });

  it('accepts a matrix: URI with an authority, a fragment and surrounding space', () => {
    expect(parseMatrixLink(' matrix://wired.example/r/lain:wired.example#top ')).toStrictEqual({
      kind: 'alias',
      id: '#lain:wired.example',
      via: [],
    });
  });

  it.each([
    '',
    'not a link',
    'https://example.org/#/!room:wired.example',
    'http://matrix.to/#/!room:wired.example',
    'https://matrix.to/',
    'https://matrix.to/#/',
    'https://matrix.to/#/lain',
    'https://matrix.to/#/!room:wired.example/$ev/extra',
    'https://matrix.to/#/!room:wired.example/',
    'https://matrix.to/#/!room:wired.example/notanevent',
    'https://matrix.to/#/@lain:wired.example/$ev',
    'https://matrix.to/#/%E0%A4%A',
    'https://matrix.to/#/!room:wired.example/%E0%A4%A',
    'matrix:',
    'matrix:x/lain:wired.example',
    'matrix:constructor/lain:wired.example',
    'matrix:r/',
    'matrix:r/lain',
    'matrix:r/lain:wired.example/e',
    'matrix:r/lain:wired.example/e/',
    'matrix:r/lain:wired.example/x/ev',
    'matrix:r/lain:wired.example/e/ev/more',
    'matrix:u/lain:wired.example/e/ev',
    'matrix:r/%E0%A4%A',
    'javascript:alert(1)',
  ])('rejects %j', (url) => {
    expect(parseMatrixLink(url)).toBeNull();
  });
});

describe(matrixLinkRoute, () => {
  it('maps each kind of link onto its hash route', () => {
    expect(matrixLinkRoute({ id: '#a:b.example' })).toStrictEqual({
      kind: 'matrixAlias',
      value: '#a:b.example',
    });
    expect(matrixLinkRoute({ id: '@a:b.example' })).toStrictEqual({
      kind: 'matrixUser',
      value: '@a:b.example',
    });
    expect(matrixLinkRoute({ id: '!a:b.example' })).toStrictEqual({
      kind: 'matrixRoom',
      value: '!a:b.example',
    });
    expect(matrixLinkRoute({ id: '!a:b.example', eventId: '$e' })).toStrictEqual({
      kind: 'matrixRoom',
      value: '!a:b.example',
      event: '$e',
    });
  });

  it('opens an event of an alias as the alias', () => {
    expect(matrixLinkRoute({ id: '#a:b.example', eventId: '$e' })).toStrictEqual({
      kind: 'matrixAlias',
      value: '#a:b.example',
    });
  });
});

describe(matrixToLink, () => {
  it('writes a room, an event and an alias as matrix.to permalinks', () => {
    expect(matrixToLink({ id: '!room:a.example', via: [] })).toBe(
      'https://matrix.to/#/!room:a.example',
    );
    expect(matrixToLink({ id: '!room:a.example', eventId: '$ev', via: ['a.example'] })).toBe(
      'https://matrix.to/#/!room:a.example/$ev?via=a.example',
    );
    expect(matrixToLink({ id: '#lain:a.example', via: [] })).toBe(
      'https://matrix.to/#/#lain:a.example',
    );
  });

  it('writes every via server, a port readable and an awkward event id escaped', () => {
    const link = matrixToLink({
      id: '!room:a.example',
      eventId: '$a/b+c',
      via: ['a.example:8448', 'b.example'],
    });

    expect(link).toBe(
      'https://matrix.to/#/!room:a.example/$a%2Fb%2Bc?via=a.example:8448&via=b.example',
    );
    expect(parseMatrixLink(link)).toStrictEqual({
      kind: 'event',
      id: '!room:a.example',
      eventId: '$a/b+c',
      via: ['a.example:8448', 'b.example'],
    });
  });
});
