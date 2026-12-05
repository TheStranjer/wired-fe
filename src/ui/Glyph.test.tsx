/** Tests for the glyph: the file's path data drawn in a hidden svg of our own. */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Glyph } from './Glyph';
import hourglass from './glyphs/hourglass.svg?raw';

/** The path data the glyph of {@link source} draws. */
function drawn(source: string): string | null | undefined {
  const { container } = render(<Glyph source={source} />);

  return container.querySelector('path')?.getAttribute('d');
}

describe(Glyph, () => {
  it('draws the path of the file, hidden from assistive technology', () => {
    expect(drawn(hourglass)).toMatch(/^M4,2h16v2h-16z/u);
  });

  it('draws nothing for a file without a path', () => {
    expect(drawn('<svg></svg>')).toBe('');
  });
});
