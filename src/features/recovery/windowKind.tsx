/**
 * The `recovery` window kind (WFE-392, decision 13, docs/MATRIX.md): an
 * account's secret storage and the recovery key that opens it, `{ kind:
 * 'recovery', accountKey, target: null }`, a float by default. The app opens it
 * when cross-signing is ready and the account has no recovery, and `/recovery`
 * opens it on demand; ./RecoveryWindow shows the status or the setup. Nothing
 * is posted into it, so the definition carries no `onPost`.
 */

import { RecoveryWindow } from './RecoveryWindow';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'recovery',
  topic: (window) => window.title,
  Component: RecoveryWindow,
};
