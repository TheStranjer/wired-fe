/**
 * The `drafts` window kind (WFE-465): one account's unsent drafts, the window
 * `/drafts` opens (./DraftsWindow). Plain text typed here posts as the
 * window's account (src/state/postAsWindowAccount).
 */

import { DraftsWindow } from './DraftsWindow';
import { t } from '../../i18n/translate';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'drafts',
  topic: () => t('features.drafts.topic'),
  Component: DraftsWindow,
  onPost: postAsWindowAccount,
};
