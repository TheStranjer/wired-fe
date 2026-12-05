/**
 * What `/filters` does, by itself or through `/as` (decision 6, WFE-457): with
 * no word it opens the account's filters window; `add` adds a filter and
 * `remove` takes one away, by its phrase or by its row number in that window.
 * They act as the posting account (a focused filters window's own), whose
 * instance must carry `filtersV1`. A typed `remove` is its own confirmation;
 * the window's button asks first.
 */

import { unquoted } from './atFlag';
import { filtersUsage, parseFilterAdd } from './filterArgs';
import { placedRun } from './openWindowRun';
import { NOT_LOGGED_IN, OK, fail } from './outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from './types';
import { splitFirstWord } from './words';
import type { StoredAccount } from '../accounts/accountStore';
import { createFilter, deleteFilter } from '../api/endpoints/filters';
import { type ApiError, describeApiError } from '../api/errors';
import type { FilterV1 } from '../api/schemas/filter';
import { requireFeature } from '../capabilities/requireFeature';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import { contextWords } from '../state/filterChoices';
import { type FilterTarget, changeFilters, reloadFilters, staleNotice } from '../state/filterEdit';
import { filtersWindowOpen } from '../state/filtersWindow';
import { postingAccount } from '../state/postingAccount';
import { activeAccount } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** Who a change is made as, and from where. */
type Acting = { readonly account: StoredAccount; readonly context: CommandContext };

/** A row number, as `remove` takes it. */
const ROW = /^#([1-9]\d*)$/u;

/** The account's filters as the state layer changes them. */
function targetOf({ account, context }: Acting): FilterTarget {
  const session = { origin: account.origin, token: account.token };
  return {
    accountKey: account.key,
    dispatch: context.dispatch,
    withToken: async (call) => await call(session),
  };
}

/** Print the confirmation, and the warning when the list could not be reloaded. */
function report(context: CommandContext, text: string, stale: ApiError | null): CommandOutcome {
  context.print(text);
  if (stale !== null) {
    context.print(staleNotice(stale), 'warn');
  }
  return OK;
}

/** `add <phrase> …`. */
async function add(args: string, acting: Acting): Promise<CommandOutcome> {
  const input = parseFilterAdd(args);
  if (!input.ok) {
    return fail(input.error);
  }
  const changed = await changeFilters(
    targetOf(acting),
    async (session) => await createFilter(session, input.value),
  );
  if (!changed.ok) {
    return fail(describeApiError(changed.error));
  }
  const { phrase } = input.value;
  return report(acting.context, t('commands.defs.filters.added', { phrase }), changed.value);
}

/** The filter in row {@link number} of the list the window shows, else of the instance's. */
async function byRow(number: string, acting: Acting): Promise<Result<FilterV1, string>> {
  let list = acting.context.state.filters.get(acting.account.key);
  if (list === undefined) {
    const fetched = await reloadFilters(targetOf(acting));
    if (!fetched.ok) {
      return err(describeApiError(fetched.error));
    }
    list = fetched.value;
  }
  const item = list[Number(number) - 1];
  return item === undefined ? err(t('commands.defs.filters.no_entry', { number })) : ok(item);
}

/** The one filter with exactly {@link phrase}, in any case; several are listed and refused. */
async function byPhrase(phrase: string, acting: Acting): Promise<Result<FilterV1, string>> {
  const fetched = await reloadFilters(targetOf(acting));
  if (!fetched.ok) {
    return err(describeApiError(fetched.error));
  }
  const wanted = phrase.toLowerCase();
  const rows = fetched.value
    .map((filter, index) => ({ filter, number: String(index + 1) }))
    .filter(({ filter }) => filter.phrase.toLowerCase() === wanted);
  const [first, ...others] = rows;
  if (first === undefined) {
    return err(t('commands.defs.filters.no_match', { phrase }));
  }
  if (others.length === 0) {
    return ok(first.filter);
  }
  for (const { filter, number } of rows) {
    const values = { number, phrase: filter.phrase, contexts: contextWords(filter.context) };
    acting.context.print(t('commands.defs.filters.match', values));
  }
  return err(t('commands.defs.filters.several', { phrase, remove: 'remove' }));
}

/** `remove <phrase>` or `remove #<n>`. */
async function remove(args: string, acting: Acting): Promise<CommandOutcome> {
  const word = unquoted(args);
  if (word === '') {
    return fail(filtersUsage());
  }
  const row = ROW.exec(word)?.[1];
  const found = row === undefined ? await byPhrase(word, acting) : await byRow(row, acting);
  if (!found.ok) {
    return fail(found.error);
  }
  const { id, phrase } = found.value;
  const changed = await changeFilters(
    targetOf(acting),
    async (session) => await deleteFilter(session, id),
  );
  if (!changed.ok) {
    return fail(describeApiError(changed.error));
  }
  return report(acting.context, t('commands.defs.filters.removed', { phrase }), changed.value);
}

/** Run the subcommand in {@link args} as {@link acting}. */
async function dispatchWord(args: string, acting: Acting): Promise<CommandOutcome> {
  const [word, rest] = splitFirstWord(args);
  switch (word.toLowerCase()) {
    case '':
      acting.context.dispatchWindows(filtersWindowOpen(acting.account));
      return OK;
    case 'add':
      return await add(rest, acting);
    case 'remove':
      return await remove(rest, acting);
    default:
      return fail(filtersUsage());
  }
}

/** Who the command acts as without `/as`: who the focused window posts as, else the active one. */
function focused(context: CommandContext): StoredAccount | null {
  const win = activeWindow(context.windows);
  return postingAccount(context.state, win)?.account ?? activeAccount(context.state);
}

/** The run of `/filters`, by itself or {@link as} another account. */
export function filtersRun(as: StoredAccount | null = null): CommandDefinition['run'] {
  return placedRun(async (args, context) => {
    const account = as ?? focused(context);
    if (account === null) {
      return NOT_LOGGED_IN;
    }
    const gate = requireFeature(context, account.key, 'filtersV1');
    return gate.ok ? await dispatchWord(args, { account, context }) : fail(gate.error);
  });
}
