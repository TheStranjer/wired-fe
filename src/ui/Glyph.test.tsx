/** Tests for `<Glyph>`: a hidden svg drawing the named path. */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Glyph } from './Glyph';
import { GLYPHS } from './glyphs';

describe(Glyph, () => {
  it('draws the named path in an svg hidden from assistive technology', () => {
    const { container } = render(<Glyph name="reply" />);

    const svg = container.querySelector('svg');

    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('focusable', 'false');
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
    expect(svg?.querySelector('path')).toHaveAttribute('d', GLYPHS.reply);
    expect(svg?.querySelector('path')).toHaveAttribute('fill', 'currentColor');
  });
});
