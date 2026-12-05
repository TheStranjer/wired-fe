/**
 * Sending a report (decision 27). A post fetched from another instance than
 * the reporting account's (`/as`, a feed) has another id there, so it is
 * looked up by its address first; a ticked post that cannot be found stops the
 * send rather than being left out unsaid.
 */

import { type NewReport, createReport } from '../../api/endpoints/reports';
import { search } from '../../api/endpoints/search';
import { describeApiError } from '../../api/errors';
import type { ApiSession } from '../../api/session';
import { t } from '../../i18n/translate';
import { type Result, err, ok } from '../../lib/result';
import type { ReportPost } from '../../state/report';

/** The id {@link post} has on the session's instance. */
async function idOf(session: ApiSession, post: ReportPost): Promise<Result<string, string>> {
  if (post.origin === session.origin) {
    return ok(post.status.id);
  }
  const address = post.status.url ?? post.status.uri;
  const found = await search(session, address, { resolve: true, type: 'statuses', limit: 1 });
  if (!found.ok) {
    return err(describeApiError(found.error));
  }
  const match = found.value.statuses[0];
  return match === undefined ? err(t('features.report.post_not_found')) : ok(match.id);
}

/** The ids of {@link posts} on the session's instance, or the first failure. */
async function idsOf(
  session: ApiSession,
  posts: readonly ReportPost[],
): Promise<Result<readonly string[], string>> {
  const ids: string[] = [];
  for (const post of posts) {
    const id = await idOf(session, post);
    if (!id.ok) {
      return id;
    }
    ids.push(id.value);
  }
  return ok(ids);
}

/** Send the report {@link build} makes of the ids of {@link posts}; the error is words to show. */
export async function sendReport(
  session: ApiSession,
  posts: readonly ReportPost[],
  build: (statusIds: readonly string[]) => NewReport,
): Promise<Result<null, string>> {
  const ids = await idsOf(session, posts);
  if (!ids.ok) {
    return ids;
  }
  const sent = await createReport(session, build(ids.value));
  return sent.ok ? ok(null) : err(describeApiError(sent.error));
}
