# Glyphs

The pixel icons WiredFE shares with Wired Droid (its `core/designsystem` `Glyph` set, `res/drawable/ic_*.xml`), one SVG per meaning. Each is drawn on a 12-cell grid in a 24-unit view box (every cell is 2×2), as one `<path>` with `fill="currentColor"`, so the element that shows it sets its colour from the theme tokens. A file is named for what the glyph means, not the shape it draws, and starts with a comment saying both.

Nothing imports these files yet; they are only the source shapes. The component that draws them should read a file's `d` attribute (for example through Vite's `?raw` import) and render its own `<svg><path d={…} /></svg>`, `aria-hidden`, with the accessible name on the control around it. It must not inject the file's markup.

To change a glyph, change it here and in Wired Droid alike, so the two clients keep one look.
