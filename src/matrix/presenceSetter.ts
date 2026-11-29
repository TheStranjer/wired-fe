/**
 * The Matrix side of `/away` and `/back` (WFE-378): sets an account's Matrix
 * presence with its session and, once the homeserver took it, tells the sync
 * loop whether to hold `unavailable` (`/away`) or go back to following the
 * reader's activity (`/back`).
 */
import { setAway } from './outgoingPresence';
import { matrixSessionFor } from './session';
import { describeApiError } from '../api/errors';
import { type PresenceUpdate, setPresenceStatus } from '../api/matrix/presence';
import { t } from '../i18n/translate';
import type { RefreshDeps } from '../state/refreshSession';

/** Sets {@link accountKey}'s presence; null when it was set, else the message to show. */
export async function setMatrixPresence(
  deps: RefreshDeps,
  accountKey: string,
  update: Omit<PresenceUpdate, 'userId'>,
): Promise<string | null> {
  const session = matrixSessionFor(deps, accountKey);
  if (session === null) {
    return t('commands.matrix_signed_out');
  }
  const result = await setPresenceStatus(session, { ...update, userId: session.userId });
  if (!result.ok) {
    return describeApiError(result.error);
  }
  setAway(accountKey, update.presence === 'unavailable');
  return null;
}
