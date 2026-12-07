/**
 * The `/list` subcommands that manage whole lists: `open` shows a list's
 * timeline, `new` makes a list, `rename` retitles it and the windows showing
 * it, and `delete` asks first — the dialog does the deleting. Each takes the
 * text after its subcommand and refuses with a message, changing nothing, when
 * it is wrong.
 */
import { messageChoice } from './argumentChoice';
import type { FlagSpec } from './choiceTypes';
import {
  actingLists,
  keepLists,
  listUsage,
  type ListsActing,
  namedList,
  splitListPrefix,
} from './listContext';
import { OK, fail } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import { createList, type ListFields, updateList } from '../api/endpoints/lists';
import { describeApiError } from '../api/errors';
import { REPLIES_POLICIES } from '../api/schemas/list';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import { wordsOf } from '../lib/words';
import { unquoted } from '../state/lists';
import { listRetitles, listWindowOpen } from '../state/listWindow';

/** `--replies <followed|list|none>`: whose replies the list shows; its words are the {@link REPLIES_POLICIES}. */
export const REPLIES_FLAG: FlagSpec = {
  flag: '--replies',
  description: 'commands.flag_choices.replies.description',
  detail: 'commands.flag_choices.replies.detail',
  values: () =>
    REPLIES_POLICIES.map((policy) =>
      messageChoice(policy, { description: `commands.flag_choices.replies.${policy}` }),
    ),
};

/** A trailing `--replies` and the word after it, if there is one. */
const TRAILING_REPLIES = new RegExp(String.raw`(?:^|\s)${REPLIES_FLAG.flag}(?:\s+(\S+))?\s*$`, 'u');

/** The `<title> [--replies <policy>]` of `new` as what the instance is sent. */
function newFields(text: string): Result<ListFields, CommandOutcome> {
  const found = TRAILING_REPLIES.exec(text);
  const title = unquoted(text.slice(0, found?.index).trim());
  if (title === '') {
    return err(listUsage('new <title>'));
  }
  if (found === null) {
    return ok({ title });
  }
  const policy = REPLIES_POLICIES.find((each) => each === found[1]?.toLowerCase());
  return policy === undefined
    ? err(fail(t('commands.list_replies', { words: REPLIES_POLICIES.join('|') })))
    : ok({ title, replies_policy: policy });
}

/** `open <list>`: show the list's timeline, or activate the window that already does. */
export async function listOpen(text: string, context: CommandContext): Promise<CommandOutcome> {
  if (text === '') {
    return listUsage('open <list>');
  }
  const acting = await actingLists(context);
  if (!acting.ok) {
    return acting.error;
  }
  const list = namedList(acting.value, text);
  if (!list.ok) {
    return list.error;
  }
  context.dispatchWindows(listWindowOpen(list.value, acting.value.account.key));
  return OK;
}

/** `new <title>`: make a list. */
export async function listNew(text: string, context: CommandContext): Promise<CommandOutcome> {
  const fields = newFields(text);
  if (!fields.ok) {
    return fields.error;
  }
  const acting = await actingLists(context);
  if (!acting.ok) {
    return acting.error;
  }
  const made = await createList(acting.value.session, fields.value);
  if (!made.ok) {
    return fail(describeApiError(made.error));
  }
  keepLists(context, acting.value, [...acting.value.lists, made.value]);
  context.print(t('commands.list_made', { title: made.value.title }));
  return OK;
}

/** Retitles the list `<list> <title>` names among {@link acting}'s. */
async function renameAs(
  acting: ListsActing,
  text: string,
  context: CommandContext,
): Promise<CommandOutcome> {
  const named = splitListPrefix(acting.lists, text);
  if (named === null) {
    return fail(t('commands.list_not_found', { name: unquoted(text) }));
  }
  const old = named.list;
  const changed = await updateList(acting.session, old.id, { title: unquoted(named.rest) });
  if (!changed.ok) {
    return fail(describeApiError(changed.error));
  }
  const lists = acting.lists.map((list) => (list.id === old.id ? changed.value : list));
  keepLists(context, acting, lists);
  for (const action of listRetitles(context.windows.windows, acting.account.key, changed.value)) {
    context.dispatchWindows(action);
  }
  context.print(t('commands.list_renamed', { old: old.title, title: changed.value.title }));
  return OK;
}

/** `rename <list> <title>`: give the list a new title. */
export async function listRename(text: string, context: CommandContext): Promise<CommandOutcome> {
  if (wordsOf(text).length < 2) {
    return listUsage('rename <list> <title>');
  }
  const acting = await actingLists(context);
  return acting.ok ? await renameAs(acting.value, text, context) : acting.error;
}

/** `delete <list>`: ask whether to delete it. */
export async function listDelete(text: string, context: CommandContext): Promise<CommandOutcome> {
  if (text === '') {
    return listUsage('delete <list>');
  }
  const acting = await actingLists(context);
  if (!acting.ok) {
    return acting.error;
  }
  const list = namedList(acting.value, text);
  if (!list.ok) {
    return list.error;
  }
  const ask = { accountKey: acting.value.account.key, list: list.value };
  context.dispatch({ type: 'askListDelete', ask });
  return OK;
}
