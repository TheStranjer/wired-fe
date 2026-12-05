/**
 * The scrobble ("listen") endpoints of the Pleroma dialect (decision 23):
 * `POST /api/v1/pleroma/scrobble` posts what the session's account is
 * listening to and `GET /api/v1/pleroma/accounts/<id>/scrobbles` pages an
 * account's listens, newest first. Wired, Pleroma and Akkoma serve both;
 * Mastodon serves neither. Only callers that have checked the `scrobbles`
 * capability (decision 5) may send them, and a 404 or 501 answer drops it
 * (`forgetIfUnsupported` in src/capabilities).
 */
import * as v from 'valibot';

import { type Result, err } from '../../lib/result';
import type { ApiError } from '../errors';
import { type Page, type PageRequest, pageQuery } from '../page';
import { type Scrobble, ScrobbleSchema } from '../schemas/scrobble';
import type { Visibility } from '../schemas/status';
import { type ApiSession, sessionRequestData, sessionRequestPage } from '../session';

/** A listen to post; blank optional fields are not sent. */
export type ScrobbleDraft = {
  readonly title: string;
  readonly artist?: string;
  readonly album?: string;
  /** The track's length in whole milliseconds. */
  readonly lengthMs?: number;
  /** An http(s) address of the track. */
  readonly externalLink?: string;
  /** The server's default (`public`) when omitted; `local` is refused. */
  readonly visibility?: Visibility;
};

/** Why a post failed: the request's {@link ApiError}, or a `local` draft that was never sent. */
export type ScrobbleError = ApiError | { readonly kind: 'localOnly' };

/** The list body: an array of listens. */
const ScrobbleListSchema: v.GenericSchema<unknown, readonly Scrobble[]> = v.array(ScrobbleSchema);

/** `{ [key]: value }` trimmed, or nothing when {@link value} is unset or blank. */
function filled(key: string, value: string | undefined): Readonly<Record<string, string>> {
  const text = value?.trim() ?? '';
  return text === '' ? {} : { [key]: text };
}

/** The JSON body of a post. The link is spelled `externalLink`, the name Pleroma reads. */
function scrobbleBody(draft: ScrobbleDraft): Readonly<Record<string, unknown>> {
  return {
    title: draft.title,
    ...filled('artist', draft.artist),
    ...filled('album', draft.album),
    ...(draft.lengthMs === undefined ? {} : { length: draft.lengthMs }),
    ...filled('externalLink', draft.externalLink),
    ...(draft.visibility === undefined ? {} : { visibility: draft.visibility }),
  };
}

/**
 * Posts {@link draft} as {@link session}'s account and answers the created
 * listen. A listen cannot be local-only, so a `local` draft answers
 * `localOnly` without a request. A refusal of the server (422 for a blank or
 * too long title, a bad link or visibility) is its `http` error.
 */
export async function postScrobble(
  session: ApiSession,
  draft: ScrobbleDraft,
): Promise<Result<Scrobble, ScrobbleError>> {
  if (draft.visibility === 'local') {
    return err({ kind: 'localOnly' });
  }
  return sessionRequestData(session, {
    path: '/api/v1/pleroma/scrobble',
    method: 'POST',
    json: scrobbleBody(draft),
    schema: ScrobbleSchema,
  });
}

/**
 * One page of the listens of account {@link accountId}, newest first, with the
 * cursors of its `Link` header. The server picks the size when the page names
 * no limit. The optional signal can cancel the request, which answers the
 * `aborted` error.
 */
export async function listScrobbles(
  session: ApiSession,
  accountId: string,
  ...[page, signal]: [page?: PageRequest | undefined, signal?: AbortSignal]
): Promise<Result<Page<Scrobble>, ApiError>> {
  return sessionRequestPage(session, {
    path: `/api/v1/pleroma/accounts/${encodeURIComponent(accountId)}/scrobbles`,
    query: pageQuery(page),
    schema: ScrobbleListSchema,
    signal,
  });
}
