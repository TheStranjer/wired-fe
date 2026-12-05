/**
 * What `/scheduled` does, by itself or through `/as` (decision 6, decision
 * 20): with no word it opens the account's scheduled window; `cancel <n>` and
 * `move <n> <time>` act on the post with that row number. The numbers are the
 * window's: its list when it has one loaded, else the instance's, in the same
 * order. They act as the focused scheduled window's account, else the active
 * one. A typed `cancel` is its own confirmation, as `/delete a3` is; the
 * window's button asks first.
 */

import { unquoted } from './atFlag';
import { placedRun } from './openWindowRun';
import { NOT_LOGGED_IN, OK, fail } from './outcome';
import { parseInput } from './parseInput';
import type { CommandContext, CommandDefinition, CommandOutcome } from './types';
import { splitFirstWord } from './words';
import type { StoredAccount } from '../accounts/accountStore';
import {
  cancelScheduled,
  listScheduled,
  rescheduleStatus,
} from '../api/endpoints/scheduledStatuses';
import { describeApiError } from '../api/errors';
import type { ScheduledStatus } from '../api/schemas/scheduledStatus';
import type { ApiSession } from '../api/session';
import { activeLocale } from '../i18n/activeLocale';
import { formatSchedule } from '../i18n/format';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import { accountWindowOpen } from '../state/accountWindow';
import { resolveSchedule, scheduledNote } from '../state/schedule';
import { shownScheduled, soonestFirst } from '../state/scheduledActions';
import { accountByKey, activeAccount } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** Who a change is made as, and from where. */
type Acting = { readonly account: StoredAccount; readonly context: CommandContext };

/** The refusal of arguments that are no subcommand. */
function usage(): string {
  const text = t('commands.defs.scheduled.usage');
  return t('commands.defs.scheduled.usage_error', { usage: text });
}

/** The session {@link account} signs with. */
function sessionOf(account: StoredAccount): ApiSession {
  return { origin: account.origin, token: account.token };
}

/** The post with row number {@link word}. */
async function entry(word: string, acting: Acting): Promise<Result<ScheduledStatus, string>> {
  if (!/^[1-9]\d*$/u.test(word)) {
    return err(usage());
  }
  const { account, context } = acting;
  let list = shownScheduled(context.state, account.key);
  if (list === undefined) {
    const fetched = await listScheduled(sessionOf(account));
    if (!fetched.ok) {
      return err(describeApiError(fetched.error));
    }
    list = soonestFirst(fetched.value);
  }
  const item = list[Number(word) - 1];
  return item === undefined
    ? err(t('commands.defs.scheduled.no_entry', { number: word }))
    : ok(item);
}

/** `cancel <n>`: delete the post and take it off the list. */
async function cancel(word: string, acting: Acting): Promise<CommandOutcome> {
  const found = await entry(word, acting);
  if (!found.ok) {
    return fail(found.error);
  }
  const { account, context } = acting;
  const { id, scheduled_at: at } = found.value;
  const deleted = await cancelScheduled(sessionOf(account), id);
  if (!deleted.ok) {
    return fail(describeApiError(deleted.error));
  }
  context.dispatch({ type: 'scheduled', accountKey: account.key, change: { kind: 'drop', id } });
  const { clockFormat } = context.state.settings;
  const time = formatSchedule(activeLocale(), new Date(at), clockFormat);
  context.print(t('commands.defs.scheduled.cancelled', { time }));
  return OK;
}

/** `move <n> <time>`: check the time, then send it and re-sort the list. */
async function move(args: string, acting: Acting): Promise<CommandOutcome> {
  const [word, written] = splitFirstWord(args);
  const { account, context } = acting;
  const { clockFormat } = context.state.settings;
  const time = resolveSchedule(unquoted(written), { now: context.now(), clockFormat });
  if (!time.ok) {
    return fail(time.error);
  }
  const found = await entry(word, acting);
  if (!found.ok) {
    return fail(found.error);
  }
  const moved = await rescheduleStatus(sessionOf(account), found.value.id, time.value);
  if (!moved.ok) {
    return fail(describeApiError(moved.error));
  }
  context.dispatch({
    type: 'scheduled',
    accountKey: account.key,
    change: { kind: 'put', item: moved.value },
  });
  context.print(scheduledNote(moved.value.scheduled_at, clockFormat));
  return OK;
}

/** The account a change acts as: the focused scheduled window's, else the active one. */
function focused(context: CommandContext): StoredAccount | null {
  const { kind, accountKey } = activeWindow(context.windows).ref;
  const own = kind === 'scheduled' ? accountByKey(context.state, accountKey) : null;
  return own ?? activeAccount(context.state);
}

/** Open the window of {@link account}, or of the active account. */
function open(account: StoredAccount | null, context: CommandContext): CommandOutcome {
  const whose = account ?? activeAccount(context.state);
  if (whose === null) {
    return NOT_LOGGED_IN;
  }
  const { activeAccountKey } = context.state;
  context.dispatchWindows(accountWindowOpen('scheduled', whose, activeAccountKey));
  return OK;
}

/** The run of `/scheduled`, by itself or {@link as} another account. */
export function scheduledRun(as: StoredAccount | null = null): CommandDefinition['run'] {
  return placedRun(async (args, context) => {
    const [word, rest] = splitFirstWord(args);
    if (word === '') {
      return open(as, context);
    }
    const account = as ?? focused(context);
    if (account === null) {
      return NOT_LOGGED_IN;
    }
    switch (word.toLowerCase()) {
      case 'cancel':
        return await cancel(rest, { account, context });
      case 'move':
        return await move(rest, { account, context });
      default:
        return fail(usage());
    }
  });
}

/** {@link line} run as {@link account} when it is `/scheduled`, for `/as`; null otherwise. */
export function scheduledAs(
  line: string,
  account: StoredAccount,
  context: CommandContext,
): Promise<CommandOutcome> | null {
  const parsed = parseInput(line);
  return parsed.kind === 'command' && parsed.name === 'scheduled'
    ? scheduledRun(account)(parsed.rest, context)
    : null;
}
