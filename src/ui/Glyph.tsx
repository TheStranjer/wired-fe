/**
 * One pixel glyph (decision 20), drawn from its path data in the colour of the
 * text around it. It is decoration: the control that holds it carries the name.
 */
import type { JSX } from 'react';

import styles from './Glyph.module.css';
import { GLYPHS, type GlyphName } from './glyphs';

/** The icon meaning `name`. */
export function Glyph(props: { readonly name: GlyphName }): JSX.Element {
  return (
    <svg aria-hidden="true" className={styles['glyph']} focusable="false" viewBox="0 0 24 24">
      <path d={GLYPHS[props.name]} fill="currentColor" />
    </svg>
  );
}
