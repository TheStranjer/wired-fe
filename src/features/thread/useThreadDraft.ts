/**
 * The text of a thread window's docked box and its unsent draft (WFE-465):
 * the draft of a reply to the window's target post, over the prefill
 * ./threadReply gives.
 */

import { replyAuthor, replyDefaults } from './threadReply';
import { draftContext } from '../../state/drafts';
import { useAppState } from '../../state/StateContext';
import { type BoxDraft, useBoxDraft } from '../../views/useBoxDraft';
import type { WindowState } from '../../windows/model';

/** The box's draft, and whether the box still waits for the post it answers. */
export function useThreadDraft(
  win: WindowState,
  mediaCount: number,
): { readonly box: BoxDraft; readonly waiting: boolean } {
  const state = useAppState();
  const { target, accountKey } = win.ref;
  const opened = replyDefaults(state, win);
  const box = useBoxDraft({
    accountKey: target === null ? null : accountKey,
    context: draftContext({ kind: 'reply', id: target ?? '' }),
    box: 'thread',
    to: replyAuthor(state, win),
    opened,
    mediaCount,
  });
  return { box, waiting: opened === null };
}
