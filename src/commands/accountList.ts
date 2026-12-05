/**
 * What `/account` and `/account list` print: one numbered line per signed-in
 * account, `>` marking the active one, each followed by its unread
 * notifications when it has any (decision 22).
 */
import { NOT_LOGGED_IN, OK } from './outcome';
import type { CommandContext, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';
import { unreadBadge } from '../lib/unreadBadge';

/** The unread badge after an account's line, with its space; empty when nothing is unread. */
function badgeOf(context: CommandContext, accountKey: string): string {
  const unread = context.state.unread.get(accountKey);
  const badge = unread === undefined ? null : unreadBadge(unread.count, unread.capped);
  return badge === null ? '' : ` ${badge}`;
}

/** One listing line: marker, 1-based number, then the `@`-prefixed handle. */
function listLine(account: StoredAccount, number: number, active: boolean): string {
  return `${active ? '>' : ' '} ${String(number)}: @${account.handle}`;
}

/** Print one line per account, `>` on the active one. */
export function printAccounts(context: CommandContext): CommandOutcome {
  const { list, activeKey } = context.stores.accounts;
  const accounts = list();
  if (accounts.length === 0) {
    return NOT_LOGGED_IN;
  }
  const active = activeKey();
  for (const [index, account] of accounts.entries()) {
    const line = listLine(account, index + 1, account.key === active);
    context.print(`${line}${badgeOf(context, account.key)}`);
  }
  return OK;
}
