/**
 * The `devices` window kind (WFE-402, decision 13): the sessions of one Matrix
 * account, opened by `/devices` as `{ kind: 'devices', accountKey, target: <the
 * account key> }` (src/state/devicesWindow). ./DevicesWindow lists them with
 * their verified marks and the verify, rename and sign-out actions. Nothing is
 * posted here.
 */

import { DevicesWindow } from './DevicesWindow';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'devices',
  topic: (window) => window.title,
  Component: DevicesWindow,
};
