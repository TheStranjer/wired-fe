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
import { printAction } from './appState';
import { publishedAction } from './catchUpSignal';
import { type Draft, draftToNewStatus } from './draft';
import { statusesAction } from './pageActions';
import { withPostLanguage } from './postLanguage';
import { withFreshToken } from './refreshSession';
import { scheduledNote } from './schedule';
import { accountByKey, sessionHasFeature } from './selectors';
import type { PostContext } from './windowKind';
import { createStatus } from '../api/endpoints/statusWrite';
import { describeApiError } from '../api/errors';
import type { CreatedStatus } from '../api/schemas/scheduledStatus';
import { t } from '../i18n/translate';
import { type Result, err } from '../lib/result';

/**
 * Creates the status for {@link params.accountKey} through the session that
 * account gives, and adds it to `params.windowId` as newer. Returns the error
 * to print, or null when the post is up: no session at all, or whatever
 * {@link describeApiError} says of a failed create. A scheduled answer adds
 * nothing to the scrollback and says when it goes out instead (decision 25).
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
  const answer = created.value;
  context.dispatch(
    answer.kind === 'posted'
      ? statusesAction(params.windowId, [answer.status], 'newer')
      : printAction(
          params.windowId,
          'info',
          scheduledNote(answer.scheduled.scheduled_at, context.state.settings.clockFormat),
        ),
  );
  return null;
}

/**
 * What a create sets off: a post is reported, so the account's home catches up
 * (decision 21); a scheduled one is no post yet and only joins the account's
 * open scheduled window (decision 25).
 */
function reportCreated(
  dispatch: PostContext['dispatch'],
  accountKey: string,
  created: CreatedStatus,
): void {
  if (created.kind === 'scheduled') {
    const change = { kind: 'put', item: created.scheduled } as const;
    dispatch({ type: 'scheduled', accountKey, change });
    return;
  }
  dispatch(publishedAction(accountKey));
}

/**
 * Creates the status for {@link accountKey} and hands it back without adding it
 * to any scrollback — what a window that shows no posts (the composer) needs.
 * A draft with a time answers a scheduled status instead (decision 25). What
 * either answer sets off is {@link reportCreated}'s. The error is the message to
 * print: no session at all, or whatever
 * {@link describeApiError} says of a failed create.
 */
export async function createPost(
  context: Pick<PostContext, 'state' | 'dispatch' | 'refresh'>,
  accountKey: string | null,
  draft: Draft,
): Promise<Result<CreatedStatus, string>> {
  const { state, dispatch } = context;
  if (isAnonKey(accountKey)) {
    return err(t('commands.sign_in_to_act'));
  }
  const account = accountByKey(state, accountKey);
  if (account === null) {
    return err(t('state.not_logged_in'));
  }
  const refresh = context.refresh ?? { refresher: null, dispatch, getState: () => state };
  const spoken = withPostLanguage(state, account.key, draft);
  const status = draftToNewStatus(
    spoken,
    state.settings.defaultVisibility,
    sessionHasFeature(state, account.key, 'explicitAddressing'),
  );
  const key = crypto.randomUUID();
  const created = await withFreshToken(
    refresh,
    account.key,
    async (session) => await createStatus(session, status, key),
  );
  if (!created.ok) {
    return err(describeApiError(created.error));
  }
  reportCreated(dispatch, account.key, created.value);
  return created;
}
