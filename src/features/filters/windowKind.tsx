/**
 * The `filters` window kind (decisions 13 and 15, WFE-457): one account's
 * keyword filters, one window per account (`{ kind: 'filters', accountKey,
 * target: null }`). Opened by `/filters`. Plain text typed here posts as the
 * window's account (src/state/postAsWindowAccount).
 */

import { FiltersWindow } from './FiltersWindow';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'filters',
  topic: (window) => window.title,
  Component: FiltersWindow,
  onPost: postAsWindowAccount,
};
