/**
 * What `/who` does (decision 6, WFE-458), by itself or `/as` another account:
 * resolve the post as the other post commands do (a boost is its original),
 * then open that post's engagement window on the asked list. Typed in an
 * engagement window with no label, it moves that window to the list. Through
 * `/as` the post is first found on that account's instance.
 */

import { placedRun, takesPlacement } from './openWindowRun';
import { OK, fail } from './outcome';
import { printedLabel } from './statusLabel';
import { type StatusTarget, resolveStatusTarget } from './targets';
import type { CommandContext, CommandDefinition, CommandOutcome } from './types';
import type { StoredAccount } from '../accounts/accountStore';
import { search } from '../api/endpoints/search';
import { describeApiError } from '../api/errors';
import { requireFeature } from '../capabilities/requireFeature';
import { t } from '../i18n/translate';
import type { EngagementTab } from '../lib/engagementTab';
import { type Result, err, ok } from '../lib/result';
import { engagementStep, engagementWindowOpen } from '../state/engagementWindow';
import { activeWindow } from '../windows/model';

/** The word that asks for each list; no word means favourites. */
const TAB_WORDS: ReadonlyMap<string, EngagementTab> = new Map([
  ['', 'favourites'],
  ['favs', 'favourites'],
  ['boosts', 'boosts'],
  ['reactions', 'reactions'],
]);

/** Why {@link accountKey} cannot show {@link tab}, or null when it can. */
function refusal(
  context: CommandContext,
  accountKey: string | null,
  tab: EngagementTab,
): string | null {
  if (tab !== 'reactions') {
    return null;
  }
  const gate = requireFeature(context, accountKey, 'emojiReactions');
  return gate.ok ? null : gate.error;
}

/** Move the active engagement window to the list {@link args} names; null when this is not that. */
function stepped(args: string, context: CommandContext): CommandOutcome | null {
  const win = activeWindow(context.windows);
  const tab = TAB_WORDS.get(args.trim().toLowerCase());
  if (win.ref.kind !== 'engagement' || tab === undefined) {
    return null;
  }
  const refused = refusal(context, win.ref.accountKey, tab);
  if (refused !== null) {
    return fail(refused);
  }
  for (const action of engagementStep(win, tab)) {
    context.dispatchWindows(action);
  }
  return OK;
}

/** The id of {@link target}'s post as {@link account}'s instance knows it. */
async function idFor(
  target: StatusTarget,
  account: StoredAccount | null,
): Promise<Result<string, string>> {
  const { status, session } = target;
  if (account === null || account.origin === session.origin) {
    return ok(status.id);
  }
  const query = status.url ?? status.uri;
  const found = await search(account, query, { resolve: true, type: 'statuses', limit: 1 });
  if (!found.ok) {
    return err(describeApiError(found.error));
  }
  const [match] = found.value.statuses;
  return match === undefined
    ? err(t('commands.defs.who.not_found', { handle: account.handle }))
    : ok(match.id);
}

/** Which list of which post, and `/as`'s account if any. */
type Asked = {
  readonly target: StatusTarget;
  readonly tab: EngagementTab;
  readonly as: StoredAccount | null;
};

/** Open the list {@link asked} names, read by `/as`'s account or the post's own. */
async function open(context: CommandContext, asked: Asked): Promise<CommandOutcome> {
  const { target, tab, as } = asked;
  const accountKey = as?.key ?? target.accountKey;
  const refused = refusal(context, accountKey, tab);
  if (refused !== null) {
    return fail(refused);
  }
  const id = await idFor(target, as);
  if (!id.ok) {
    return fail(id.error);
  }
  const { status } = target;
  const label = printedLabel(context, status);
  const subject = {
    statusId: id.value,
    accountKey,
    label: label === status.id ? null : label,
    acct: status.account.acct,
  };
  context.dispatchWindows(engagementWindowOpen(subject, tab));
  return OK;
}

/** The run of `/who`, by itself or {@link as} another account. */
export function engagementRun(as: StoredAccount | null = null): CommandDefinition['run'] {
  const placed = placedRun(async (args, context) => {
    const target = resolveStatusTarget(args, context, 'read');
    if (!target.ok) {
      return fail(target.error);
    }
    const tab = TAB_WORDS.get(target.value.rest.trim().toLowerCase());
    if (tab === undefined) {
      return fail(t('commands.defs.who.usage_error', { usage: t('commands.defs.who.usage') }));
    }
    return await open(context, { target: target.value, tab, as });
  });
  // A step stays in its pane, so it is taken before placement applies.
  return takesPlacement(
    async (args, context) =>
      (as === null ? stepped(args, context) : null) ?? (await placed(args, context)),
  );
}
