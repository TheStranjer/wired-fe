/**
 * `/list add <list> @user` and `/list remove <list> @user`: the handle is
 * resolved through the acting account's instance and put on or taken off the
 * list. A refusal — a 422 for adding somebody the account does not follow — is
 * passed on in the server's own words.
 */
import { actingLists, listUsage, type ListsActing, namedList } from './listContext';
import { OK, fail } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import { findAccountByHandle } from '../api/endpoints/accountRead';
import { addListMembers, removeListMembers } from '../api/endpoints/lists';
import { describeApiError } from '../api/errors';
import type { List } from '../api/schemas/list';
import { t } from '../i18n/translate';
import { wordsOf } from '../lib/words';

/** Which way a membership changes. */
type Change = 'add' | 'remove';

/** One change asked for: which way, of which list, for which handle. */
type Asked = { readonly change: Change; readonly list: List; readonly handle: string };

/** Resolves the handle and changes the list. */
async function changeAs(
  acting: ListsActing,
  { change, list, handle }: Asked,
  context: CommandContext,
): Promise<CommandOutcome> {
  const found = await findAccountByHandle(acting.session, handle);
  if (!found.ok) {
    const error = describeApiError(found.error);
    return fail(t('commands.no_account_lookup', { handle, error }));
  }
  const send = change === 'add' ? addListMembers : removeListMembers;
  const changed = await send(acting.session, list.id, [found.value.id]);
  if (!changed.ok) {
    return fail(describeApiError(changed.error));
  }
  context.dispatch({ type: 'listMembership' });
  const values = { acct: found.value.acct, title: list.title };
  context.print(
    t(change === 'add' ? 'commands.list_added' : 'commands.list_removed', { ...values }),
  );
  return OK;
}

/** The subcommand of {@link change}: the last word is the handle, what precedes it the list. */
export function listMembership(
  change: Change,
): (text: string, context: CommandContext) => Promise<CommandOutcome> {
  return async (text, context) => {
    const words = wordsOf(text);
    const handle = words.at(-1) ?? '';
    const ref = words.slice(0, -1).join(' ');
    if (ref === '' || !handle.includes('@')) {
      return listUsage(`${change} <list> @user`);
    }
    const acting = await actingLists(context);
    if (!acting.ok) {
      return acting.error;
    }
    const list = namedList(acting.value, ref);
    return list.ok
      ? await changeAs(acting.value, { change, list: list.value, handle }, context)
      : list.error;
  };
}
