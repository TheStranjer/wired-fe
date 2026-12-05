/**
 * Whose follow request `/accept` and `/reject` answer (decision 6): a word
 * with an `@` is a handle, looked up the way `/whois` does it; a label names
 * a follow request notification of the active window; no word means the
 * navigation selection, when it is a follow request. Under `/as` another
 * account answers, and a labelled or selected asker is looked up again on
 * that account's instance.
 */

import type { CommandContext } from './types';
import { splitFirstWord } from './words';
import { fullHandle } from '../accounts/handle';
import { findAccountByHandle } from '../api/endpoints/accountRead';
import { describeApiError } from '../api/errors';
import type { Account } from '../api/schemas/account';
import type { ApiSession } from '../api/session';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import { isAnonKey } from '../state/anonAccount';
import type { NotificationLineData } from '../state/buffer';
import { requestForLabel, selectedRequest } from '../state/followRequestLines';
import { accountByKey, activeBuffer, sessionFor, windowAccountKey } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** One request to answer: who asked, and the account that answers. */
export type RequestTarget = {
  readonly account: Account;
  readonly accountKey: string;
  readonly session: ApiSession;
};

/** The answering account and its session. */
type Acting = Pick<RequestTarget, 'accountKey' | 'session'>;

/** The account stored under {@link key} as one that can answer, or why not. */
function actingAs(context: CommandContext, key: string | null): Result<Acting, string> {
  if (isAnonKey(key)) {
    return err(t('commands.sign_in_to_act'));
  }
  const session = sessionFor(context.state, key);
  return key === null || session === null
    ? err(t('commands.not_logged_in'))
    : ok({ accountKey: key, session });
}

/** The account {@link handle} names on the answering account's instance. */
async function byHandle(handle: string, acting: Acting): Promise<Result<RequestTarget, string>> {
  const found = await findAccountByHandle(acting.session, handle);
  return found.ok
    ? ok({ account: found.value, ...acting })
    : err(t('commands.no_account_lookup', { handle, error: describeApiError(found.error) }));
}

/** The follow request line a label, or else the selection, names. */
function namedLine(context: CommandContext, word: string): Result<NotificationLineData, string> {
  const buffer = activeBuffer(context.state);
  if (word === '') {
    const selected = selectedRequest(buffer);
    return selected === null ? err(t('commands.select_request_first')) : ok(selected);
  }
  const labelled = requestForLabel(buffer, word);
  return labelled === null ? err(t('commands.no_request_here', { label: word })) : ok(labelled);
}

/**
 * The asker of the request on {@link line}, answered by the line's account,
 * or by {@link asKey} when `/as` named another.
 */
async function fromLine(
  context: CommandContext,
  line: NotificationLineData,
  asKey: string | null,
): Promise<Result<RequestTarget, string>> {
  const windowKey = windowAccountKey(context.state, activeWindow(context.state.windows).id);
  const lineKey = line.accountKey ?? windowKey;
  const acting = actingAs(context, asKey ?? lineKey);
  if (!acting.ok) {
    return acting;
  }
  const { account } = line.notification;
  if (acting.value.accountKey === lineKey) {
    return ok({ account, ...acting.value });
  }
  const origin = accountByKey(context.state, lineKey)?.origin ?? acting.value.session.origin;
  return await byHandle(`@${fullHandle(account, origin)}`, acting.value);
}

/** The request {@link args} names, answered by {@link asKey} when `/as` gave one. */
export async function resolveRequestTarget(
  args: string,
  context: CommandContext,
  asKey: string | null,
): Promise<Result<RequestTarget, string>> {
  const [word] = splitFirstWord(args);
  if (word.includes('@')) {
    const windowKey = windowAccountKey(context.state, activeWindow(context.state.windows).id);
    const acting = actingAs(context, asKey ?? windowKey);
    return acting.ok ? await byHandle(word, acting.value) : acting;
  }
  const line = namedLine(context, word);
  return line.ok ? await fromLine(context, line.value, asKey) : line;
}
