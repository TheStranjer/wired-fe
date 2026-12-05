/**
 * Draws one of the shared pixel icons (./glyphs): the `d` of the file's one
 * path, in an `<svg>` of our own, so the file's markup is never injected. It
 * takes the text's colour and size and is hidden from assistive technology;
 * the control around it carries the name.
 */

import type { JSX } from 'react';

import styles from './Glyph.module.css';

/** The path data of a glyph file. */
const PATH = /\sd="([^"]*)"/u;

/** The glyph whose SVG file text is {@link source}. */
export function Glyph({ source }: { readonly source: string }): JSX.Element {
  return (
    <svg aria-hidden="true" className={styles['glyph']} focusable="false" viewBox="0 0 24 24">
      <path d={PATH.exec(source)?.[1] ?? ''} fill="currentColor" />
    </svg>
  );
}
