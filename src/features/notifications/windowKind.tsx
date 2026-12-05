/**
 * The `notifications` window kind (AGENTS.md "Windows, like IRC buffers"): one
 * account's notification list — who mentioned, boosted, favourited and followed
 * it — drawn by ./NotificationsWindow: filter chips over the shared
 * scrollback, filled by the shared loader (src/views/useNotifications).
 * Plain text typed while it is active posts as the window's account
 * (src/state/postAsWindowAccount) without entering the list, which is not a
 * timeline; a `posted as @handle` line confirms it.
 */

import { NotificationsCatchUp, NotificationsWindow } from './NotificationsWindow';
import { t } from '../../i18n/translate';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import type { WindowKindDefinition } from '../../state/windowKind';

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'notifications',
  topic: () => t('features.notifications.topic'),
  Component: NotificationsWindow,
  CatchUp: NotificationsCatchUp,
  onPost: postAsWindowAccount,
};
