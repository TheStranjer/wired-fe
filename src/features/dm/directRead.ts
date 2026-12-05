/**
 * How a DM window reads its conversation, for its first load and its catch-up
 * (./useDirect): the one-on-one with the window's target, the thread around
 * its last word, and the read mark.
 */

import { listConversations, markConversationRead } from '../../api/endpoints/conversations';
import { getContext } from '../../api/endpoints/statusRead';
import type { ApiError } from '../../api/errors';
import type { PageRequest } from '../../api/page';
import type { PageCursor } from '../../api/pagination';
import type { Conversation } from '../../api/schemas/conversation';
import type { Status } from '../../api/schemas/status';
import { type Result, ok } from '../../lib/result';
import type { WithToken } from '../../state/refreshSession';
import type { Dispatch } from '../../state/StateContext';

/** How many conversation pages one load reads, and how many each one holds. */
const MAX_PAGES = 3;
const PAGE_SIZE = 40;

/** The window's inputs, as one job. */
export type DirectJob = {
  readonly withToken: WithToken;
  /** The handle of the person to find a conversation with, as the window has it. */
  readonly target: string;
  readonly windowId: string;
  readonly signal: AbortSignal;
  readonly dispatch: Dispatch;
  /** Nobody is looking at the window, so reading it marks nothing read. */
  readonly unseen?: boolean;
};

/** Whether {@link conversation} is the one-on-one with {@link wanted} that can show a word. */
function isWithTarget(conversation: Conversation, wanted: string): boolean {
  const [only] = conversation.accounts;
  return (
    conversation.accounts.length === 1 &&
    only?.acct.toLowerCase() === wanted &&
    conversation.last_status !== null
  );
}

/**
 * The most recent conversation that is the target's alone: pages at most
 * {@link MAX_PAGES} deep through the newest-first list, following the Link
 * cursors, and stops at the first match; null when none of them matches, and
 * {@link ApiError} when a page refuses.
 */
export async function findConversation(
  job: DirectJob,
  wanted: string,
): Promise<Result<Conversation | null, ApiError>> {
  let cursor: PageCursor | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const request: PageRequest = { limit: PAGE_SIZE, ...(cursor === null ? {} : { cursor }) };
    const found = await job.withToken(
      async (session) => await listConversations(session, request, job.signal),
    );
    if (!found.ok) {
      return found;
    }
    const match = found.value.items.find((conversation) => isWithTarget(conversation, wanted));
    if (match !== undefined) {
      return ok(match);
    }
    if (found.value.links.next === null) {
      break;
    }
    cursor = found.value.links.next;
  }
  return ok(null);
}

/** The thread around {@link last}, newest first. */
export async function readConversation(
  job: DirectJob,
  last: Status,
): Promise<Result<readonly Status[], ApiError>> {
  const around = await job.withToken(
    async (session) => await getContext(session, last.id, job.signal),
  );
  if (!around.ok) {
    return around;
  }
  return ok([...around.value.ancestors, last, ...around.value.descendants].toReversed());
}

/** Tell the instance the conversation has been read. */
export async function markRead(job: DirectJob, conversation: Conversation): Promise<void> {
  await job.withToken(async (session) => await markConversationRead(session, conversation.id));
}
