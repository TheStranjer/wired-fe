/**
 * Lends the views the way to open a Matrix link (WFE-387): the composition
 * root's {@link MatrixLinkProvider}, whose opener is ./openMatrixLink bound to
 * the app's refresh deps, which read the newest state at click time.
 */

import { useCallback } from 'react';
import type { JSX, ReactNode } from 'react';

import { openMatrixLink } from './openMatrixLink';
import type { ClickModifiers } from '../lib/clickModifiers';
import type { MatrixLink } from '../lib/matrixLinks';
import { useRefreshDeps } from '../state/RefreshContext';
import { MatrixLinkProvider } from '../views/MatrixLinkContext';

/** Put the app's Matrix link opener in front of {@link children}. */
export function MatrixLinkHost(props: { readonly children: ReactNode }): JSX.Element {
  const deps = useRefreshDeps();
  const opener = useCallback(
    (link: MatrixLink, click: ClickModifiers) => openMatrixLink(link, click, deps),
    [deps],
  );
  return <MatrixLinkProvider opener={opener}>{props.children}</MatrixLinkProvider>;
}
