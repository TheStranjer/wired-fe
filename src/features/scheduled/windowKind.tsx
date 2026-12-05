/**
 * The `scheduled` window kind (decisions 13 and 24): one account's posts
 * waiting to go out, one window per account (`{ kind: 'scheduled', accountKey,
 * target: null }`). Opened by `/scheduled`. Plain text typed here posts as the
 * window's account (src/state/postAsWindowAccount).
 */

import { ScheduledWindow } from './ScheduledWindow';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'scheduled',
  topic: (window) => window.title,
  Component: ScheduledWindow,
  onPost: postAsWindowAccount,
};
