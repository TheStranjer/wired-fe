/** Tests for reading the path data out of a glyph's SVG source. */
import { describe, expect, it } from 'vitest';

import { glyphPath } from './glyphPath';

describe(glyphPath, () => {
  it('returns the d of the path', () => {
    const svg =
      '<!-- A dot. -->\n<svg viewBox="0 0 24 24"><path fill="currentColor" d="M2,2h2v2h-2z"/></svg>';

    expect(glyphPath(svg)).toBe('M2,2h2v2h-2z');
  });

  it('throws on a file without a path', () => {
    expect(() => glyphPath('<svg viewBox="0 0 24 24"></svg>')).toThrow('no path');
  });
});
