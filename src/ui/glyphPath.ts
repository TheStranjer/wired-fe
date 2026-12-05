/**
 * Reads the path data out of a pixel glyph's SVG source (decision 20), so
 * `<Glyph>` can draw its own `<svg>` and the file's markup is never injected.
 */

/** The `d` attribute of the path in `svg`; throws when there is none. */
export function glyphPath(svg: string): string {
  const d = / d="([^"]+)"/.exec(svg)?.[1];
  if (d === undefined) {
    throw new Error('glyph file has no path');
  }
  return d;
}
