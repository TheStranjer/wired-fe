/**
 * What the `/list` subcommands and `/lists` share: the account they act as
 * (the one `/as` named, else the active one), that account's lists read fresh
 * from its instance and kept in the app state, finding a list by id or title,
 * and the words after a subcommand.
 */
import { NOT_LOGGED_IN, fail } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';
import { getLists } from '../api/endpoints/lists';
import { describeApiError } from '../api/errors';
import type { List } from '../api/schemas/list';
import type { ApiSession } from '../api/session';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import { wordsOf } from '../lib/words';
import { findList, unquoted } from '../state/lists';
import { accountByKey } from '../state/selectors';

/** The subcommand words of `/list`, in the order completion offers them. */
export const LIST_SUBCOMMANDS: readonly string[] = [
  'open',
  'new',
  'rename',
  'delete',
  'add',
  'remove',
];

/** Who a list command acts as, how it signs, and the lists that account has now. */
export type ListsActing = {
  readonly account: StoredAccount;
  readonly session: ApiSession;
  readonly lists: readonly List[];
};

/** The account the command runs as, or null when nobody is signed in. */
export function listsAccount(context: CommandContext): StoredAccount | null {
  return accountByKey(context.state, context.asAccountKey ?? context.state.activeAccountKey);
}

/** The refusal of a subcommand given the wrong words: its form, behind `/list`. */
export function listUsage(form: string): CommandOutcome {
  return fail(t('commands.usage', { usage: `/list ${form}` }));
}

/** The acting account with its lists as the instance has them now. */
export async function actingLists(
  context: CommandContext,
): Promise<Result<ListsActing, CommandOutcome>> {
  const account = listsAccount(context);
  if (account === null) {
    return err(NOT_LOGGED_IN);
  }
  const session = { origin: account.origin, token: account.token };
  const read = await getLists(session);
  if (!read.ok) {
    return err(fail(describeApiError(read.error)));
  }
  context.dispatch({ type: 'lists', accountKey: account.key, lists: read.value });
  return ok({ account, session, lists: read.value });
}

/** Keep {@link lists} as the acting account's lists. */
export function keepLists(
  context: CommandContext,
  acting: ListsActing,
  lists: readonly List[],
): void {
  context.dispatch({ type: 'lists', accountKey: acting.account.key, lists });
}

/** The list {@link ref} names, or the refusal saying there is none. */
export function namedList(acting: ListsActing, ref: string): Result<List, CommandOutcome> {
  const list = findList(acting.lists, ref);
  return list === null
    ? err(fail(t('commands.list_not_found', { name: unquoted(ref.trim()) })))
    : ok(list);
}

/** A list and the words after its name. */
type Named = { readonly list: List; readonly rest: string };

/** A quoted name and what follows it. */
const QUOTED_FIRST = /^("[^"]*")\s+(.*)$/u;

/** {@link text} read as a quoted name and the rest. */
function quotedPrefix(lists: readonly List[], found: RegExpExecArray): Named | null {
  const list = findList(lists, String(found[1]));
  return list === null ? null : { list, rest: String(found[2]) };
}

/**
 * Splits `<list> <more words>` where the list's title may hold spaces: a
 * quoted name, else the longest run of leading words that names a list and
 * leaves at least one word over; null when none does.
 */
export function splitListPrefix(lists: readonly List[], text: string): Named | null {
  const quoted = QUOTED_FIRST.exec(text);
  if (quoted !== null) {
    return quotedPrefix(lists, quoted);
  }
  const words = wordsOf(text);
  for (let length = words.length - 1; length > 0; length -= 1) {
    const list = findList(lists, words.slice(0, length).join(' '));
    if (list !== null) {
      return { list, rest: words.slice(length).join(' ') };
    }
  }
  return null;
}
