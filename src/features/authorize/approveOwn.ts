/**
 * The approval of WiredFE's own request (WFE-407): the account is already
 * signed in, so the overlay sends the JSON verdict of the consent box under
 * the account's own token (`POST /oauth/authorize`) and follows the returned
 * redirect, so the normal callback (`completeLogin`, `bindMatrix`) finishes
 * the login. Every failure is one sentence.
 */

import { authorizeBody } from './authorizeBody';
import { describeAuthorizeError } from './describeError';
import { settle } from './settle';
import { redirectUriFor } from '../../accounts/callback';
import { postAuthorize } from '../../api/endpoints/authorize';
import type { ApiSession } from '../../api/session';
import { t } from '../../i18n/translate';

/** The one status line for a failed approval, with its {@link reason}. */
function failure(reason: string): string {
  return t('features.authorize.matrix_failed', { reason });
}

/**
 * Approve the own request {@link query} under {@link session}'s token and send
 * the browser to the redirect that comes back through {@link navigate}. Null
 * when the browser is on its way; else the status line that says why not.
 */
export async function approveOwn(
  session: ApiSession,
  query: Readonly<Record<string, string>>,
  navigate: (url: string) => void,
): Promise<string | null> {
  const fallback = { redirectUri: redirectUriFor(window.location), scopes: [], state: null };
  const answer = await postAuthorize(session, authorizeBody(query, fallback, true));
  if (!answer.ok) {
    return failure(describeAuthorizeError(answer.error));
  }
  const settled = settle(answer.value, navigate);
  if (settled.kind === 'finished') {
    return null;
  }
  return failure(settled.kind === 'error' ? settled.message : t('features.authorize.no_redirect'));
}
