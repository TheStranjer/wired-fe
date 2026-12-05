/**
 * The report endpoints (decision 26): `POST /api/v1/reports` sends an account,
 * and optionally some of its posts, to the moderators, and
 * `GET /api/v1/instance/rules` lists the rules a report may cite. Wired,
 * Mastodon, Pleroma and Akkoma serve both; `category` and `rule_ids` are
 * Mastodon 3.5+, so the caller gives them only where rules exist. The answered
 * `Report` object matters only as success.
 */
import * as v from 'valibot';

import type { ReportCategory } from '../../lib/report';
import { type Result, ok } from '../../lib/result';
import type { ApiError } from '../errors';
import { type ApiSession, sessionRequestData } from '../session';

/** One report; a field left undefined is not sent. */
export type NewReport = {
  readonly accountId: string;
  readonly statusIds?: readonly string[] | undefined;
  readonly comment?: string | undefined;
  /** Whether a copy goes to the remote account's server. */
  readonly forward?: boolean | undefined;
  readonly category?: ReportCategory | undefined;
  /** The broken rules, with the `violation` category. */
  readonly ruleIds?: readonly string[] | undefined;
};

/** One rule of an instance; `text` and `hint` are plain text from the server. */
export type InstanceRule = {
  readonly id: string;
  readonly text: string;
  readonly hint: string;
};

/** The rules document: an array, a missing or null hint read as empty. */
const RulesSchema: v.GenericSchema<unknown, readonly InstanceRule[]> = v.array(
  v.object({
    id: v.string(),
    text: v.string(),
    hint: v.pipe(
      v.optional(v.nullable(v.string()), ''),
      v.transform((hint) => hint ?? ''),
    ),
  }),
);

/** Sends {@link report} to the moderators of the session's instance. */
export async function createReport(
  session: ApiSession,
  report: NewReport,
): Promise<Result<unknown, ApiError>> {
  return sessionRequestData(session, {
    path: '/api/v1/reports',
    method: 'POST',
    // JSON.stringify leaves the undefined fields out of the body.
    json: {
      account_id: report.accountId,
      status_ids: report.statusIds,
      comment: report.comment,
      forward: report.forward,
      category: report.category,
      rule_ids: report.ruleIds,
    },
    schema: v.unknown(),
  });
}

/** The rules of the session's instance; a 404 means it has none. */
export async function instanceRules(
  session: ApiSession,
  signal?: AbortSignal,
): Promise<Result<readonly InstanceRule[], ApiError>> {
  const answered = await sessionRequestData(session, {
    path: '/api/v1/instance/rules',
    schema: RulesSchema,
    signal,
  });
  const missing = !answered.ok && answered.error.kind === 'http' && answered.error.status === 404;
  return missing ? ok([]) : answered;
}
