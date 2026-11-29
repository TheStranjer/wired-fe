/**
 * The seam between a link in rendered content and the Matrix client (WFE-387):
 * the composition root provides the way to open a `matrix.to` or `matrix:`
 * link inside the app, for an account that has Matrix, so the views never
 * import the route slice. Without a provider no link is opened and every one
 * keeps its browser behaviour.
 */

import { createContext, use } from 'react';
import type { JSX, ReactNode } from 'react';

import type { ClickModifiers } from '../lib/clickModifiers';
import type { MatrixLink } from '../lib/matrixLinks';

/**
 * Opens {@link link} as {@link click} places the window (decision 13) and
 * answers true; answers false, and does nothing, when no signed-in account has
 * Matrix, so the browser follows the link as before.
 */
export type MatrixLinkOpener = (link: MatrixLink, click: ClickModifiers) => boolean;

/** The opener of a tree with no provider: it opens nothing. */
const NO_OPENER: MatrixLinkOpener = () => false;

const MatrixLinkContext = createContext<MatrixLinkOpener>(NO_OPENER);

/** Put {@link opener} in front of {@link children}. */
export function MatrixLinkProvider(props: {
  readonly opener: MatrixLinkOpener;
  readonly children: ReactNode;
}): JSX.Element {
  return <MatrixLinkContext value={props.opener}>{props.children}</MatrixLinkContext>;
}

/** The opener the app lends, or the one that opens nothing. */
export function useMatrixLinkOpener(): MatrixLinkOpener {
  return use(MatrixLinkContext);
}
