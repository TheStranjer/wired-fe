/**
 * The `matrixAccount` window kind (WFE-356, decision 13, docs/MATRIX.md): the
 * account-management screen a Matrix client's link opens, `{ kind:
 * 'matrixAccount', accountKey, target: <the request as a query string> }`
 * (src/state/matrixAccountWindow), a float by default. It opens from the
 * `#/matrix/account` route (src/app/useMatrixAccountRoute); nothing is posted
 * into it, so the definition carries no `onPost`.
 */

import { MatrixAccountWindow } from './MatrixAccountWindow';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'matrixAccount',
  topic: (window) => window.title,
  Component: MatrixAccountWindow,
};
