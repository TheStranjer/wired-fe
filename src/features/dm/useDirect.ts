/**
 * The one-shot load of one DM window (WFE-108, AGENTS.md "Windows, like IRC
 * buffers"): the private conversation the window's handle is in, found by
 * paging through the stored conversations — up to three pages of forty,
 * newest activity first — until one names exactly the window's target, the
 * one-on-one conversation with them. The endpoint answers newest first, so
 * the first match is the most recent; its last status is fetched with its
 * context the way the thread window loads a conversation (./useThread), and
 * the whole thread — ancestors, the last word, replies — lands as one
 * newest-first `statuses` action, which the buffer turns back around. The
 * conversation is then marked read, so the unread count goes down with the
 * messages now on screen. A handle nobody has ever messaged says so into the
 * window and closes the load: typing starts the conversation
 * (./windowKind). A failed fetch prints its description the way the page
 * loaders do, and a fetch whose window closed while the instance was
 * thinking reports nothing at all. A catch-up (decision 21) finds the
 * conversation again and merges what is new; one of a window no pane draws
 * leaves it unread.
 */

import { type DirectJob, findConversation, markRead, readConversation } from './directRead';
import { type ApiError, describeApiError } from '../../api/errors';
import type { Conversation } from '../../api/schemas/conversation';
import type { Status } from '../../api/schemas/status';
import { t } from '../../i18n/translate';
import { loadAction, statusesAction } from '../../state/pageActions';
import { failJob, printToJob, useOneShotCatchUp, useOneShotLoad } from '../../views/useOneShotLoad';

export type { DirectJob } from './directRead';

/** Say nothing has been said with the window's target yet, and close the load. */
function printNothing(job: DirectJob): void {
  printToJob(job, 'info', t('features.dm.no_messages', { target: job.target }));
  job.dispatch(loadAction(job.windowId, 'loaded', { exhausted: true }));
}

/**
 * Show the conversation {@link last} leads: fetch its context and report the
 * whole thread as one newest-first `statuses` batch with an exhausted load,
 * then mark the conversation read. A half that refuses prints its
 * description and fails the load, and a job whose window closed while the
 * instance was thinking reports nothing at all.
 */
async function showConversation(
  job: DirectJob,
  conversation: Conversation,
  last: Status,
): Promise<void> {
  const thread = await readConversation(job, last);
  if (job.signal.aborted) {
    return;
  }
  if (!thread.ok) {
    failJob(job, thread.error);
    return;
  }
  job.dispatch(statusesAction(job.windowId, thread.value, 'newer'));
  job.dispatch(loadAction(job.windowId, 'loaded', { exhausted: true }));
  await markRead(job, conversation);
}

/** Print why a catch-up could not read the conversation; the buffer stays as it was. */
function printRefusal(job: DirectJob, error: ApiError): void {
  printToJob(job, 'error', describeApiError(error));
}

/** Merge what is new in the conversation {@link last} leads, and mark it read. */
async function mergeConversation(
  job: DirectJob,
  conversation: Conversation,
  last: Status,
): Promise<void> {
  const thread = await readConversation(job, last);
  if (job.signal.aborted) {
    return;
  }
  if (!thread.ok) {
    printRefusal(job, thread.error);
    return;
  }
  job.dispatch(statusesAction(job.windowId, thread.value, 'newer'));
  if (job.unseen !== true) {
    await markRead(job, conversation);
  }
}

/** Find the conversation again and merge it; nothing to merge when there is none. */
export async function catchUpDirect(job: DirectJob): Promise<void> {
  const found = await findConversation(job, job.target.toLowerCase());
  if (job.signal.aborted) {
    return;
  }
  if (!found.ok) {
    printRefusal(job, found.error);
    return;
  }
  const conversation = found.value;
  const last = conversation?.last_status ?? null;
  if (conversation !== null && last !== null) {
    await mergeConversation(job, conversation, last);
  }
}

/**
 * Find the window's conversation with its target and report once: its thread
 * as one batch and an exhausted load, the window's own "no messages yet"
 * line, or the first failure printed into the window. A job whose signal is
 * already aborted reports nothing at all.
 */
export async function fetchDirect(job: DirectJob): Promise<void> {
  const found = await findConversation(job, job.target.toLowerCase());
  if (job.signal.aborted) {
    return;
  }
  if (!found.ok) {
    failJob(job, found.error);
    return;
  }
  const conversation = found.value;
  const last = conversation?.last_status ?? null;
  if (conversation === null || last === null) {
    printNothing(job);
    return;
  }
  await showConversation(job, conversation, last);
}

/** {@link catchUpDirect} for a window nobody is looking at. */
async function catchUpUnseen(job: DirectJob): Promise<void> {
  await catchUpDirect({ ...job, unseen: true });
}

/** Only the catch-up of {@link useDirect}, for a window no pane draws. */
export function useUndrawnDirectCatchUp(windowId: string): void {
  useOneShotCatchUp(windowId, catchUpUnseen);
}

/**
 * Fill the DM window {@link windowId} once: while its buffer is idle and its
 * account can sign the fetch, load the conversation with its target through
 * the application's reducer and abort with the window, and catch up when
 * asked. A window with no target and no signed-in owner asks for nothing.
 */
export function useDirect(windowId: string): void {
  useOneShotLoad(windowId, fetchDirect);
  useOneShotCatchUp(windowId, catchUpDirect);
}
