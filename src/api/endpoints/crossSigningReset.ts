/**
 * The cross-signing reset approval (WFE-356): `POST
 * /api/v1/wired/matrix/cross_signing_reset` lets the signed-in user approve
 * replacing their Matrix cross-signing keys; wired-be then lets the client
 * upload new keys without a password for ten minutes, and answers when that
 * ends. An account with two-factor auth must send its `mfa_code` too. A user
 * with no Matrix identity gets a 404, a missing code or a wrong one a refusal;
 * both are the plain http error.
 */
import * as v from 'valibot';

import type { Result } from '../../lib/result';
import type { ApiError } from '../errors';
import { type ApiSession, sessionRequestData } from '../session';

/** The answer: when the approval ends, as the server wrote it. */
const ApprovalSchema = v.pipe(
  v.object({ expires_at: v.string() }),
  v.transform((body) => body.expires_at),
);

/**
 * Approves the reset for {@link session}'s account; {@link mfaCode} is sent
 * only when it is not null. The answer is when the approval ends.
 */
export async function approveCrossSigningReset(
  session: ApiSession,
  mfaCode: string | null,
): Promise<Result<string, ApiError>> {
  return sessionRequestData(session, {
    path: '/api/v1/wired/matrix/cross_signing_reset',
    method: 'POST',
    json: mfaCode === null ? {} : { mfa_code: mfaCode },
    schema: ApprovalSchema,
  });
}
