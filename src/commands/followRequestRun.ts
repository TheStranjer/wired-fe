/**
 * The body `/accept` and `/reject` share (decision 6): resolve whose request
 * it is (./requestTarget), refuse when the instance lists no pending request
 * from them, answer it, record the outcome for the notifications and rows
 * that show it, and print one line. The pending list is checked first because
 * not every backend refuses an answer to a request that is not there.
 */

import { OK, fail } from './outcome';
import { type RequestTarget, resolveRequestTarget } from './requestTarget';
import type { CommandContext, CommandOutcome } from './types';
import {
  type RequestAnswer,
  answerFollowRequest,
  listFollowRequests,
} from '../api/endpoints/followRequests';
import { type ApiError, describeApiError } from '../api/errors';
import type { PageRequest } from '../api/page';
import type { MessageKey } from '../i18n/messages';
import { t } from '../i18n/translate';
import { type Result, ok } from '../lib/result';
import type { FollowOutcome } from '../state/followRequests';

/** The most pages searched for a request before the server is left to judge. */
const MAX_PAGES = 25;

/** How many requests one searched page asks for. */
const PAGE_SIZE = 80;

/** What each answer records and prints. */
const ANSWERS: Record<RequestAnswer, { outcome: FollowOutcome; done: MessageKey }> = {
  authorize: { outcome: 'accepted', done: 'commands.request_accepted' },
  reject: { outcome: 'rejected', done: 'commands.request_rejected' },
};

/** Whether the pending list holds {@link target}'s asker, page by page. */
async function isPending(target: RequestTarget): Promise<Result<boolean, ApiError>> {
  let page: PageRequest = { limit: PAGE_SIZE };
  for (let read = 0; read < MAX_PAGES; read += 1) {
    const answer = await listFollowRequests(target.session, page);
    if (!answer.ok) {
      return answer;
    }
    if (answer.value.items.some((account) => account.id === target.account.id)) {
      return ok(true);
    }
    const { next } = answer.value.links;
    if (next === null) {
      return ok(false);
    }
    page = { cursor: next, limit: PAGE_SIZE };
  }
  return ok(true);
}

/** The refusal of an answer to a request that is not there. */
function nonePending(target: RequestTarget): CommandOutcome {
  return fail(t('commands.no_pending_request', { acct: target.account.acct }));
}

/** The failure for {@link error}; a 404 says there is no such request. */
function failed(target: RequestTarget, error: ApiError): CommandOutcome {
  return error.kind === 'http' && error.status === 404
    ? nonePending(target)
    : fail(describeApiError(error));
}

/** Send {@link action} for {@link target}, then record and print it. */
async function respond(
  context: CommandContext,
  target: RequestTarget,
  action: RequestAnswer,
): Promise<CommandOutcome> {
  const pending = await isPending(target);
  if (!pending.ok) {
    return fail(describeApiError(pending.error));
  }
  if (!pending.value) {
    return nonePending(target);
  }
  const sent = await answerFollowRequest(target.session, target.account.id, action);
  if (!sent.ok) {
    return failed(target, sent.error);
  }
  const { outcome, done } = ANSWERS[action];
  const { accountKey, account } = target;
  context.dispatch({ type: 'followRequestAnswered', accountKey, accountId: account.id, outcome });
  context.print(t(done, { acct: account.acct }));
  return OK;
}

/** The run of `/accept` or `/reject`; `/as` passes the account that answers. */
export function followRequestRun(
  action: RequestAnswer,
): (args: string, context: CommandContext, asKey?: string) => Promise<CommandOutcome> {
  return async (args, context, asKey) => {
    const target = await resolveRequestTarget(args, context, asKey ?? null);
    return target.ok ? await respond(context, target.value, action) : fail(target.error);
  };
}
