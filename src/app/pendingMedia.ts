/**
 * What the command line's pending media (WFE-126, WFE-287) do to a post that
 * is about to go out: a draft naming no media of its own carries the ids of
 * the ready ones. Before that, any ready one without a description is shown to
 * the reader in the review modal (WFE-290, src/state/mediaReview) — cancelling
 * it stops the post silently, keeping the media — and just before the post,
 * every one the reader described in the tray or the modal since it went up
 * gets its alt text from the account that owns it (src/state/describeMedia).
 * Files held for a Matrix room (src/state/heldFiles) move from the ids into the
 * draft's `files`, with the alt text as the reader left it.
 * The first refusal stops the post and comes back as the line to print, so the
 * media stay for the retry.
 */

import { COMMAND_LINE_MEDIA, composerMediaOf } from '../state/composerMedia';
import { describeMedia } from '../state/describeMedia';
import { type Draft, withPendingMedia as carryIds } from '../state/draft';
import { withHeldFiles } from '../state/heldFiles';
import { type Carried, type ReviewMedia, reviewed } from '../state/mediaReview';
import type { PostContext } from '../state/windowKind';

/** What a post of the command line runs in: the post context, and how the reader reviews alt text. */
export type MediaPostContext = PostContext & { readonly review: ReviewMedia };

/**
 * {@link draft} with the ids {@link pending} when it names none of its own;
 * the same draft otherwise, so a window that already picked its media keeps
 * exactly that list. Otherwise the post must not go out: the reader cancelled
 * the review (`cancelled`), or the tray's alt text could not be sent
 * (`refused`).
 */
export async function withPendingMedia(
  draft: Draft,
  pending: readonly string[],
  context: MediaPostContext,
): Promise<Carried> {
  const carried = carryIds(draft, pending);
  if (carried === draft) {
    return { kind: 'carried', draft };
  }
  const { state } = context;
  const media = await reviewed(
    context.review,
    COMMAND_LINE_MEDIA,
    composerMediaOf(state, COMMAND_LINE_MEDIA),
  );
  if (media === null) {
    return { kind: 'cancelled' };
  }
  const refused = await describeMedia(context, state.activeAccountKey, media);
  return refused === null
    ? { kind: 'carried', draft: withHeldFiles(carried, media) }
    : { kind: 'refused', error: refused };
}
