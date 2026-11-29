/**
 * What the Matrix moderation commands say when they stop (WFE-373): the local
 * power-level refusal that sends nothing, and the failure of a call the server
 * answered, where `M_FORBIDDEN` gets its own line.
 */

import type { ApiError } from '../api/errors';
import { describeApiError } from '../api/errors';
import { t } from '../i18n/translate';
import type { Refusal } from '../state/matrixRoomPower';

/** The line for {@link refusal} of `/command`; {@link user} names the target when there is one. */
export function describeRefusal(command: string, refusal: Refusal, user: string): string {
  switch (refusal.reason) {
    case 'level':
      return t('commands.room.power_denied', {
        command,
        needed: String(refusal.needed),
        have: String(refusal.have),
      });
    case 'outranked':
      return t('commands.room.outranked', {
        command,
        user,
        theirs: String(refusal.theirs),
        have: String(refusal.have),
      });
  }
}

/** The one line for a failed call of `/command`: the server's refusal, or the error as the status window words it. */
export function describeRoomFailure(command: string, error: ApiError): string {
  return error.kind === 'matrix' && error.error.type === 'forbidden'
    ? t('commands.room.forbidden', { command, message: error.error.message })
    : describeApiError(error);
}
