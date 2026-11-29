/**
 * The `verification` window kind (WFE-399, decision 13, docs/MATRIX.md): one
 * device verification session of a Matrix account, `{ kind: 'verification',
 * accountKey, target: <session id> }`, a float by default. It opens by itself
 * when a request arrives (src/app/useVerificationWindows). ./VerificationWindow
 * shows the session phase by phase; nothing is posted into it, so the
 * definition carries no `onPost`.
 */

import { VerificationWindow } from './VerificationWindow';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'verification',
  topic: (window) => window.title,
  Component: VerificationWindow,
};
