/**
 * The Matrix side of `/verify` (WFE-400): whether the account's machine is
 * open to verify with, and the request that starts a session through
 * ./crypto/verification.
 */
import { machineStateFor } from './crypto/machineOwner';
import { requestOwnDevice, requestUser } from './crypto/verification';
import { t } from '../i18n/translate';
import type { VerifyAnswer, VerifyRequest } from '../lib/verifyStart';

/** Why the machine of {@link accountKey} cannot verify, as one translated line; null when it is open. */
export function verifyRefusal(accountKey: string): string | null {
  switch (machineStateFor(accountKey)) {
    case 'open':
      return null;
    case 'opening':
      return t('matrix.verify_starting');
    case 'lockedElsewhere':
      return t('matrix.crypto_locked');
    case 'failed':
    case null:
      return t('matrix.verify_unavailable');
  }
}

/** Asks as {@link request} says; the session it started, or the line that says why it did not. */
export async function startVerify(
  accountKey: string,
  request: VerifyRequest,
): Promise<VerifyAnswer> {
  const session =
    request.kind === 'own'
      ? await requestOwnDevice(accountKey, request.deviceId ?? undefined)
      : await requestUser(accountKey, request.userId, request.roomId);
  return session === null
    ? { ok: false, message: t('matrix.verify_failed') }
    : { ok: true, sessionId: session.id, user: session.otherUser };
}
