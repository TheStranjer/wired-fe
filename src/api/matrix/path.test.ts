/**
 * Tests the path and query helpers of the Matrix endpoint modules.
 */
import { describe, expect, it } from 'vitest';

import { filterParam, joinPath } from './path';

describe(joinPath, () => {
  it('encodes every segment', () => {
    expect(joinPath('v3', 'rooms', '!abc:example.org', 'event', '$event')).toBe(
      '/v3/rooms/!abc%3Aexample.org/event/%24event',
    );
  });

  it('encodes an alias and keeps a slash inside a segment from splitting it', () => {
    expect(joinPath('#room:example.org', 'a/b')).toBe('/%23room%3Aexample.org/a%2Fb');
  });

  it('leaves an empty segment empty', () => {
    expect(joinPath('state', 'm.room.name', '')).toBe('/state/m.room.name/');
  });
});

describe(filterParam, () => {
  it('serialises a filter as JSON', () => {
    expect(filterParam({ contains_url: true })).toBe('{"contains_url":true}');
  });

  it('gives nothing for no filter', () => {
    expect(filterParam(undefined)).toBeUndefined();
  });
});
