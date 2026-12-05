/**
 * `/profile edit` (decision 6): open the editor of the posting account's
 * profile, or of the account `/as <handle> /profile edit` names. `/profile` is
 * an alias of `/whois` (./defs/whois), which hands the `edit` word here.
 */

import { placedRun } from './openWindowRun';
import { NOT_LOGGED_IN, OK } from './outcome';
import { parseInput } from './parseInput';
import type { CommandContext, CommandOutcome } from './types';
import { splitFirstWord } from './words';
import type { StoredAccount } from '../accounts/accountStore';
import { editProfileWindowOpen } from '../state/editProfileWindow';
import { postingAccount } from '../state/postingAccount';
import { activeAccount } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** The word after `/profile` that asks for the editor. */
export const EDIT_WORD = 'edit';

/** The names `/whois` answers to. */
const PROFILE_NAMES: readonly string[] = ['profile', 'whois', 'wi'];

/** Open the editor of {@link chosen}, else of who the focused window posts as. */
export function openProfileEditor(
  context: CommandContext,
  chosen: StoredAccount | null,
): CommandOutcome {
  const posting = postingAccount(context.state, activeWindow(context.windows));
  const account = chosen ?? posting?.account ?? activeAccount(context.state);
  if (account === null) {
    return NOT_LOGGED_IN;
  }
  context.dispatchWindows(editProfileWindowOpen(account));
  return OK;
}

/**
 * Runs {@link text}, what `/as` was given after its account, when it is a
 * profile edit line (`--in` included); null for any other text, which is a post.
 */
export function editProfileAs(
  text: string,
  account: StoredAccount,
  context: CommandContext,
): Promise<CommandOutcome> | null {
  const parsed = parseInput(text);
  if (parsed.kind !== 'command' || !PROFILE_NAMES.includes(parsed.name)) {
    return null;
  }
  const [word] = splitFirstWord(parsed.rest);
  if (word.toLowerCase() !== EDIT_WORD) {
    return null;
  }
  const run = placedRun(
    async (_args, placed) => await Promise.resolve(openProfileEditor(placed, account)),
  );
  return run(parsed.rest, context);
}
