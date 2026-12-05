/** Tests for the glyph table: every file in ./glyphs is in it and parses. */
import { describe, expect, it } from 'vitest';

import { GLYPHS } from './glyphs';

const FILES = import.meta.glob('./glyphs/*.svg');

describe('the glyph table', () => {
  it('has one entry per glyph file', () => {
    const names = Object.keys(FILES).map((path) => path.replace(/^.*\/|\.svg$/g, ''));

    expect(Object.keys(GLYPHS).sort()).toStrictEqual(names.sort());
    expect(names).toHaveLength(30);
  });

  it.each(Object.entries(GLYPHS))('holds path data for %s', (_name, d) => {
    expect(d).toMatch(/^[Mhvz0-9,.-]+$/);
  });
});
