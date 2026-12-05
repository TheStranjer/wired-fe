/**
 * What `/scrobble` does (decisions 6 and 23). Bare, it opens the scrobble
 * window of the posting account, and with a lone http(s) address it fills the
 * window's link and looks it up. Any other text is a listen posted at once, the IRC `/np`:
 * `Artist - Title` splits, anything else is the title. `/as <account>
 * /scrobble …` does the same as that account.
 */

import { placedRun } from './openWindowRun';
import { NOT_LOGGED_IN, OK, fail } from './outcome';
import { parseInput } from './parseInput';
import type { CommandContext, CommandDefinition, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';
import { requireFeature } from '../capabilities/requireFeature';
import { t } from '../i18n/translate';
import { splitArtist } from '../lib/trackTitle';
import { TITLE_MAX, titleLength } from '../state/scrobbleDraft';
import { scrobbleAudience } from '../state/scrobbleForm';
import { listenCall, listenRefused, nowPlaying } from '../state/scrobblePost';
import { scrobbleWindowOpen, scrobblingAccount } from '../state/scrobbleWindow';
import { activeWindow, windowId } from '../windows/model';

/** A lone http(s) address. */
const LINK = /^https?:\/\/\S+$/iu;

/**
 * Opens or focuses {@link account}'s scrobble window; a link that is not blank
 * is filled in and looked up.
 */
function openForm(context: CommandContext, account: StoredAccount, link: string): CommandOutcome {
  const action = scrobbleWindowOpen(account);
  context.dispatchWindows(action);
  if (link !== '') {
    const patch = { link, asked: true };
    context.dispatch({ type: 'scrobbleEdit', windowId: windowId(action.ref), patch });
  }
  return OK;
}

/** Posts {@link text} as {@link account}'s listen and prints it into the focused window. */
async function postNow(
  context: CommandContext,
  account: StoredAccount,
  text: string,
): Promise<CommandOutcome> {
  const track = splitArtist(text) ?? { title: text };
  if (titleLength(track.title) > TITLE_MAX) {
    return fail(t('commands.defs.scrobble.title_too_long', { max: TITLE_MAX }));
  }
  const visibility = scrobbleAudience(context.state.settings.defaultVisibility);
  const draft = { ...track, visibility };
  const { origin, token } = account;
  const posted = await listenCall(draft)({ origin, token });
  if (!posted.ok) {
    const { state, dispatch, stores } = context;
    return fail(
      listenRefused({ state, dispatch, profiles: stores.profiles }, origin, posted.error),
    );
  }
  context.print(nowPlaying(draft));
  return OK;
}

/** The run of `/scrobble`, by itself or {@link as} another account. */
export function scrobbleRun(as: StoredAccount | null = null): CommandDefinition['run'] {
  return placedRun(async (args, context) => {
    const account = as ?? scrobblingAccount(context.state, activeWindow(context.windows));
    if (account === null) {
      return NOT_LOGGED_IN;
    }
    const gate = requireFeature(context, account.key, 'scrobbles');
    if (!gate.ok) {
      return fail(gate.error);
    }
    const text = args.trim();
    return text === '' || LINK.test(text)
      ? openForm(context, account, text)
      : await postNow(context, account, text);
  });
}

/**
 * {@link line} run as {@link account} when it is a scrobble command, for
 * `/as`; null for any other line, which `/as` posts.
 */
export function scrobbleAs(
  line: string,
  account: StoredAccount,
  context: CommandContext,
): Promise<CommandOutcome> | null {
  const parsed = parseInput(line);
  if (parsed.kind !== 'command' || parsed.name !== 'scrobble') {
    return null;
  }
  return scrobbleRun(account)(parsed.rest, context);
}
