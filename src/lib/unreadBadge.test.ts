/** Tests for the unread badge text. */
import { describe, expect, it } from 'vitest';

import { unreadBadge } from './unreadBadge';

describe(unreadBadge, () => {
  it.each([
    [3, false, '(3)'],
    [40, true, '(40+)'],
    [100, false, '(100)'],
    [0, false, null],
  ])('writes %d (capped %s) as %s', (count, capped, text) => {
    expect(unreadBadge(count, capped)).toBe(text);
  });
});
