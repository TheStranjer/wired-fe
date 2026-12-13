/**
 * The Connected impressions endpoint of Wired (decision 28): what a reader
 * whose consent is `learning` saw and opened on the Connected timeline. Any
 * other reader is refused with a 403.
 */
import { type Result, ok } from '../../lib/result';
import type { ApiError } from '../errors';
import { ImpressionsSchema } from '../schemas/connectedImpressions';
import { type ApiSession, sessionRequestData } from '../session';

/** What a reader did with one post. */
export type Impression = {
  /** The post that was on screen. */
  readonly statusId: string;
  /** How long it stayed at least half visible, in milliseconds. */
  readonly dwellMs: number;
  /** Whether the reader opened its thread. */
  readonly openedThread: boolean;
  /** Whether the reader opened its media. */
  readonly openedMedia: boolean;
  /** Whether the reader opened a profile from it. */
  readonly openedProfile: boolean;
  /** Whether the reader opened a link in it. */
  readonly openedLink: boolean;
};

/** The snake_case wire form of {@link item}; the server takes whole milliseconds. */
function wireOf(item: Impression): Record<string, unknown> {
  return {
    status_id: item.statusId,
    dwell_ms: Math.round(item.dwellMs),
    opened_thread: item.openedThread,
    opened_media: item.openedMedia,
    opened_profile: item.openedProfile,
    opened_link: item.openedLink,
  };
}

/** Sends {@link items} (at most 200) and answers how many the server matched. */
export async function postImpressions(
  session: ApiSession,
  items: readonly Impression[],
): Promise<Result<number, ApiError>> {
  if (items.length === 0) {
    return ok(0);
  }
  const answer = await sessionRequestData(session, {
    path: '/api/v1/wired/timelines/connected/impressions',
    method: 'POST',
    json: { impressions: items.map(wireOf) },
    schema: ImpressionsSchema,
  });
  return answer.ok ? ok(answer.value.accepted) : answer;
}
