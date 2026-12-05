/**
 * The one way a postable window sends its draft (AGENTS.md "The command line is
 * the composer"): the window's own account signs it, the reader's default
 * audience fills an unset one, and the status the instance answers with is
 * added to that same window's scrollback as newer — the post shows the reader
 * where they are looking the moment it exists. Every postable window kind shares
 * this helper (src/state/windowKind), so a home window, a thread and a DM
 * behave alike; it resolves to the message to show the reader, or to null when
 * the post went through. The idempotency key is a fresh uuid, so a retried send
 * is one post (src/api/endpoints/statusWrite), also when an expired token is
 * refreshed and the create retried (./refreshSession).
 */

import { isAnonKey } from './anonAccount';
import { publishedAction } from './catchUpSignal';
import { type Draft, draftToNewStatus } from './draft';
import { statusesAction } from './pageActions';
import { withFreshToken } from './refreshSession';
import { accountByKey } from './selectors';
import type { PostContext } from './windowKind';
import { createStatus } from '../api/endpoints/statusWrite';
import { describeApiError } from '../api/errors';
import type { Status } from '../api/schemas/status';
import { t } from '../i18n/translate';
import { type Result, err } from '../lib/result';

/**
 * Creates the status for {@link params.accountKey} through the session that
 * account gives, and adds it to `params.windowId` as newer. Returns the error
 * to print, or null when the post is up: no session at all, or whatever
 * {@link describeApiError} says of a failed create.
 */
export async function postStatus(
  context: PostContext,
  params: {
    readonly accountKey: string | null;
    readonly windowId: string;
    readonly draft: Draft;
  },
): Promise<string | null> {
  const created = await createPost(context, params.accountKey, params.draft);
  if (!created.ok) {
    return created.error;
  }
  context.dispatch(statusesAction(params.windowId, [created.value], 'newer'));
  return null;
}

/**
 * Creates the status for {@link accountKey} and hands it back without adding it
 * to any scrollback — what a window that shows no posts (the composer) needs.
 * A created post is reported, so the account's home catches up (decision 21).
 * The error is the message to print: no session at all, or whatever
 * {@link describeApiError} says of a failed create.
 */
export async function createPost(
  context: Pick<PostContext, 'state' | 'dispatch' | 'refresh'>,
  accountKey: string | null,
  draft: Draft,
): Promise<Result<Status, string>> {
  const { state, dispatch } = context;
  if (isAnonKey(accountKey)) {
    return err(t('commands.sign_in_to_act'));
  }
  const account = accountByKey(state, accountKey);
  if (account === null) {
    return err(t('state.not_logged_in'));
  }
  const refresh = context.refresh ?? { refresher: null, dispatch, getState: () => state };
  const status = draftToNewStatus(draft, state.settings.defaultVisibility);
  const key = crypto.randomUUID();
  const created = await withFreshToken(
    refresh,
    account.key,
    async (session) => await createStatus(session, status, key),
  );
  if (!created.ok) {
    return err(describeApiError(created.error));
  }
  dispatch(publishedAction(account.key));
  return created;
}
