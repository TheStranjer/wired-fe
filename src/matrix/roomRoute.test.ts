/**
 * Tests for the hash route of a Matrix event (WFE-381): `#/!room:server/$event`
 * with other characters percent-encoded.
 */
import { describe, expect, it } from 'vitest';

import { roomRoute } from './roomRoute';

describe(roomRoute, () => {
  it('spells the room and the event, keeping the characters every id has', () => {
    expect(roomRoute('!abc:wired.example', '$evt')).toBe('#/!abc:wired.example/$evt');
  });

  it('encodes what would break the path', () => {
    expect(roomRoute('!a:x', '$a/b+c')).toBe('#/!a:x/$a%2Fb%2Bc');
  });
});
