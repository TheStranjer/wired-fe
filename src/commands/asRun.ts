/**
 * The commands `/as <account> …` runs as that account instead of posting the
 * line: the follow lists (./followListRun), `/profile edit` (./editProfile),
 * `/report`, and the `/mute` and `/block` a sent report offers.
 */

import { accountToggleRun } from './accountToggle';
import { editProfileAs } from './editProfile';
import { followListAs } from './followListRun';
import { parseInput } from './parseInput';
import { reportRun } from './reportRun';
import type { CommandContext, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';

/** {@link line} run as {@link account} when it is such a command; null for any other line. */
export function commandAs(
  line: string,
  account: StoredAccount,
  context: CommandContext,
): Promise<CommandOutcome> | null {
  const parsed = parseInput(line);
  if (parsed.kind !== 'command') {
    return null;
  }
  switch (parsed.name) {
    case 'report':
      return reportRun(account)(parsed.rest, context);
    case 'mute':
      return accountToggleRun('mute', 'muted', account)(parsed.rest, context);
    case 'block':
      return accountToggleRun('block', 'blocked', account)(parsed.rest, context);
    default:
      return editProfileAs(line, account, context) ?? followListAs(line, account, context);
  }
}
