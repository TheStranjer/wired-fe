/**
 * The `verifyDevice` window kind (WFE-396, decision 13, docs/MATRIX.md): the
 * offer to verify this device, `{ kind: 'verifyDevice', accountKey, target:
 * null }`, a float by default. The app opens it when an account's
 * cross-signing needs verification (src/app/useVerifyDeviceOffer) and
 * `/verifysession` opens it on demand; ./VerifyDeviceWindow offers the
 * recovery key or another device. Nothing is posted into it, so the
 * definition carries no `onPost`.
 */

import { VerifyDeviceWindow } from './VerifyDeviceWindow';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'verifyDevice',
  topic: (window) => window.title,
  Component: VerifyDeviceWindow,
};
