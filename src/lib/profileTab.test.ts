/** Tests for the profile tab words and the cycling between them. */
import { describe, expect, it } from 'vitest';

import { isProfileTab, steppedProfileTab } from './profileTab';

describe(isProfileTab, () => {
  it('knows the three tabs and no other word', () => {
    expect(['posts', 'replies', 'media', 'likes'].map(isProfileTab)).toStrictEqual([
      true,
      true,
      true,
      false,
    ]);
  });
});

describe(steppedProfileTab, () => {
  it.each([
    ['posts', 'next', 'replies'],
    ['media', 'next', 'posts'],
    ['posts', 'prev', 'media'],
    ['media', 'prev', 'replies'],
  ] as const)('from %s, %s is %s', (from, step, to) => {
    expect(steppedProfileTab(from, step)).toBe(to);
  });
});
