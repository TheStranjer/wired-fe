/**
 * Where a click on a link inside a Matrix message goes (WFE-387): a primary or
 * middle click on a `matrix.to` or `matrix:` link is offered to the app, which
 * opens it itself and has the default prevented, so no browser tab opens for
 * an internal link; any other link, or any other button, is left to the
 * browser. The one place the click's `href` is read and judged, shared by
 * every view that draws sanitized Matrix HTML.
 */
import type { MouseEvent } from 'react';

import type { MatrixLinkOpener } from './MatrixLinkContext';
import { isMiddleClick } from '../lib/clickModifiers';
import { parseMatrixLink } from '../lib/matrixLinks';

/** The click handler (for both the click and the auxiliary click) that offers a Matrix link to {@link open}. */
export function matrixLinkClick(open: MatrixLinkOpener): (event: MouseEvent<HTMLElement>) => void {
  return (event) => {
    const anchor = event.target instanceof Element ? event.target.closest('a') : null;
    const link = parseMatrixLink(anchor?.getAttribute('href') ?? '');
    const offered = event.button === 0 || isMiddleClick(event);
    if (link !== null && offered && open(link, event)) {
      event.preventDefault();
    }
  };
}
