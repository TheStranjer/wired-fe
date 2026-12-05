/**
 * The account's own posting language (WFE-467): `source.language` of
 * `GET /api/v1/accounts/verify_credentials`. Only the token's own account
 * carries a `source` block, so it is read apart from the shared account schema
 * (../schemas/account), which drops it.
 */
import * as v from 'valibot';

import { type Result, ok } from '../../lib/result';
import type { ApiError } from '../errors';
import { type ApiSession, sessionRequestData } from '../session';

/** What is read of the credential account: `source.language`, all of it optional. */
const SourceSchema = v.object({
  source: v.optional(v.nullable(v.object({ language: v.optional(v.nullable(v.string())) }))),
});

/** The posting language of {@link session}'s account; null when it has set none. */
export async function postingPreference(
  session: ApiSession,
): Promise<Result<string | null, ApiError>> {
  const answer = await sessionRequestData(session, {
    path: '/api/v1/accounts/verify_credentials',
    schema: SourceSchema,
  });
  return answer.ok ? ok(answer.value.source?.language ?? null) : answer;
}
