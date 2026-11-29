/**
 * The `rooms` window kind (WFE-368, decision 13, docs/MATRIX.md section 2.6):
 * an account's Matrix room list, `{ kind: 'rooms', accountKey, target: null }`.
 * ./RoomsWindow lists the invites, direct messages and other rooms the sync
 * loop has delivered; a row opens its `room` window placed by the click
 * (src/state/placementFromClick). There is no posting into the list.
 */

import { RoomsWindow } from './RoomsWindow';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'rooms',
  topic: (window) => window.title,
  Component: RoomsWindow,
};
