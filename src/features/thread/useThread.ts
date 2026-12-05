/**
 * The one-shot load of one thread window (WFE-104, AGENTS.md "Windows, like
 * IRC buffers"): the status the window targets and the conversation around
 * it, fetched concurrently through the window's own account with `getStatus`
 * and `getContext`. The API answers ancestors and descendants oldest first,
 * so the whole thread — ancestors, the status, replies — is reversed into API
 * order and handed to the buffer as one `statuses` action, which turns each
 * batch back around: the window reads top to bottom in conversation order.
 * The selection takes the target's line and the load ends `loaded` and
 * exhausted — a thread has no older page to ask for. A failed fetch prints
 * its description into the window the way the page loaders do, and a fetch
 * whose window closed while the instance was thinking reports nothing at all.
 * A catch-up (decision 21) reads the same thread again and merges what is new.
 */

import { getContext, getStatus } from '../../api/endpoints/statusRead';
import { type ApiError, describeApiError } from '../../api/errors';
import type { Status } from '../../api/schemas/status';
import { type Result, ok } from '../../lib/result';
import { postKey } from '../../state/bufferPosts';
import { loadAction, statusesAction } from '../../state/pageActions';
import type { WithToken } from '../../state/refreshSession';
import type { Dispatch } from '../../state/StateContext';
import {
  failJob,
  printToJob,
  useOneShotCatchUp,
  useOneShotLoad,
  type OneShotJob,
} from '../../views/useOneShotLoad';

/** The signed-in account's session, target id and cancel signal, with a dispatch. */
export type ThreadJob = {
  readonly withToken: WithToken;
  readonly id: string;
  readonly windowId: string;
  readonly signal: AbortSignal;
  readonly dispatch: Dispatch;
};

/** The status and its context, fetched concurrently, as one newest-first thread. */
async function readThread(job: ThreadJob): Promise<Result<readonly Status[], ApiError>> {
  const [found, around] = await Promise.all([
    job.withToken(async (session) => await getStatus(session, job.id, job.signal)),
    job.withToken(async (session) => await getContext(session, job.id, job.signal)),
  ]);
  if (!found.ok) {
    return found;
  }
  if (!around.ok) {
    return around;
  }
  const thread = [...around.value.ancestors, found.value, ...around.value.descendants];
  return ok(thread.toReversed());
}

/**
 * Fetch the status and its context concurrently and report once: the whole
 * thread as one newest-first `statuses` action, the selection on the target's
 * line, and the load closed exhausted; or the first failure printed into the
 * window. A job whose signal is already aborted reports nothing at all.
 */
export async function fetchThread(job: ThreadJob): Promise<void> {
  const thread = await readThread(job);
  if (job.signal.aborted) {
    return;
  }
  if (!thread.ok) {
    failJob(job, thread.error);
    return;
  }
  job.dispatch(statusesAction(job.windowId, thread.value, 'newer'));
  job.dispatch({ type: 'select', windowId: job.windowId, key: postKey(job.id) });
  job.dispatch(loadAction(job.windowId, 'loaded', { exhausted: true }));
}

/** The thread window answers its target id with one {@link fetchThread}. */
async function runThread(job: OneShotJob): Promise<void> {
  await fetchThread({ ...job, id: job.target });
}

/** Read the thread again: new replies join at the bottom; a failure only prints. */
async function catchUpThread(job: OneShotJob): Promise<void> {
  const thread = await readThread({ ...job, id: job.target });
  if (job.signal.aborted) {
    return;
  }
  if (!thread.ok) {
    printToJob(job, 'error', describeApiError(thread.error));
    return;
  }
  job.dispatch(statusesAction(job.windowId, thread.value, 'newer'));
}

/**
 * Fill the thread window {@link windowId} once: while its buffer is idle and
 * its account can sign the fetch, load its target's conversation through
 * the application's reducer and abort with the window, and catch up when asked.
 * A window with no target and no signed-in owner asks for nothing at all.
 */
export function useThread(windowId: string): void {
  useOneShotLoad(windowId, runThread);
  useThreadCatchUp(windowId);
}

/** Only the catch-up of {@link useThread}, also for a window no pane draws. */
export function useThreadCatchUp(windowId: string): void {
  useOneShotCatchUp(windowId, catchUpThread);
}
