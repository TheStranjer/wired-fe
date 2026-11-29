/**
 * Tests for parseMatrixUserId: a Matrix id splits into localpart and server,
 * ports and IPv6 literals included, and fediverse handles, bare words and
 * malformed ids are not Matrix ids.
 */
import { describe, expect, it } from 'vitest';

import { parseMatrixUserId } from './matrixUserId';

describe(parseMatrixUserId, () => {
  it.each([
    ['@alice:example.org', 'alice', 'example.org'],
    ['@alice:example.org:8448', 'alice', 'example.org:8448'],
    ['@a.b_c=d/e:[::1]:8448', 'a.b_c=d/e', '[::1]:8448'],
  ])('reads %s', (word, localpart, server) => {
    expect(parseMatrixUserId(word)).toStrictEqual({ id: word, localpart, server });
  });

  it.each([
    '@alice@other.example',
    'alice@other.example',
    '@alice',
    'alice:example.org',
    '@:example.org',
    '@alice:',
    '@alice:exa mple.org',
    '@alice:example.org@x',
    '',
  ])('does not read %j', (word) => {
    expect(parseMatrixUserId(word)).toBeNull();
  });
});
