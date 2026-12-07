/**
 * `/reply [label] [text] [--lang <code>]` (alias `/r`; decision 6, AGENTS.md navigation mode
 * "`r` reply"): answer one post in one line from wherever you are. The post
 * resolves the way the other post commands resolve theirs — a leading label
 * names a post of the active window's scrollback, otherwise the navigation
 * selection stands, and a boost answers its original. The draft is
 * {@link replyDraft}'s: it @-names the respondents the answer must address,
 * keeps the audience of a direct, private or unlisted post and carries its
 * content warning; the reader's default audience fills the rest. The active
 * window's own account signs the create through {@link createStatus}, and the
 * status the instance answers joins that very window when it shows one of
 * this account's conversations — a timeline, a thread or a dm window; the
 * target resolved from it, so it is the account the reply belongs to. Success
 * prints `↳ replied to [a3]`, naming the line the window shows; a failed
 * create comes back as what {@link describeApiError} says of it. `r` prefills
 * the line with the selected post's label; type the answer and Enter sends it.
 * With no text — `/reply a3`, the card's reply button, `Shift+r` — it opens a
 * reply composer instead (WFE-244): a composer window bound to the post, as the
 * line's account, its text holding the mentions, its audience the post's
 * capped by the default and its content warning the post's; it opens where
 * `--in`, `openIn.composer` or `replyIn` (default `float`) say. The answer is
 * in the post's language unless `--lang` names another (WFE-467).
 */

import { type NewStatus, createStatus } from '../../api/endpoints/statusWrite';
import { describeApiError } from '../../api/errors';
import { t } from '../../i18n/translate';
import { publishedAction } from '../../state/catchUpSignal';
import { composerWindowFor } from '../../state/composerWindow';
import { draftToNewStatus } from '../../state/draft';
import type { Placement } from '../../state/placement';
import { withPostLanguage } from '../../state/postLanguage';
import { replierFor } from '../../state/replier';
import { replyDraft, replyFields } from '../../state/replyDraft';
import { sessionHasFeature } from '../../state/selectors';
import { windowId } from '../../windows/model';
import { openReplyWindow, splitPlacement, takesPlacement } from '../openWindowRun';
import { OK, fail } from '../outcome';
import { addToActiveWindow, wantsComposer } from '../ownStream';
import { IN_FLAG } from '../placementFlag';
import { LANG_FLAG, type Languaged, splitLanguage } from '../postLanguageFlag';
import { targetLabel } from '../statusLabel';
import { type StatusTarget, resolveStatusTarget } from '../targets';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The create payload answering {@link target}'s post with {@link answer}'s text, in its language. */
function answerWith(context: CommandContext, target: StatusTarget, answer: Languaged): NewStatus {
  const { state } = context;
  const { rest: text, language } = answer;
  const draft = replyDraft(target.status, replierFor(state, target.accountKey), text);
  const chosen = language === undefined ? draft : { ...draft, language };
  const spoken = withPostLanguage(state, target.accountKey, chosen);
  return draftToNewStatus(
    spoken,
    state.settings.defaultVisibility,
    sessionHasFeature(state, target.accountKey, 'explicitAddressing'),
  );
}

/** Open a composer window bound to {@link target}'s post, placed and spoken as asked. */
function openComposer(
  context: CommandContext,
  target: StatusTarget,
  asked: { readonly placement: Placement | null; readonly language: string | undefined },
): CommandOutcome {
  const { placement, language } = asked;
  const open = composerWindowFor(target.accountKey, context.windows.windows);
  openReplyWindow(context, open, placement);
  const fields = replyFields(target.status, {
    ...replierFor(context.state, target.accountKey),
    accountKey: target.accountKey,
    defaultVisibility: context.state.settings.defaultVisibility,
  });
  context.dispatch({
    type: 'composerEdit',
    windowId: windowId(open.ref),
    patch: language === undefined ? fields : { ...fields, language },
  });
  return OK;
}

/** Create the answer as its window's account, echo, report. */
async function send(
  context: CommandContext,
  target: StatusTarget,
  answer: Languaged,
): Promise<CommandOutcome> {
  const created = await createStatus(
    target.session,
    answerWith(context, target, answer),
    crypto.randomUUID(),
  );
  if (!created.ok) {
    return fail(describeApiError(created.error));
  }
  addToActiveWindow(context, created.value);
  context.dispatch(publishedAction(target.accountKey));
  context.print(t('commands.defs.reply.replied', { label: targetLabel(context, target.status) }));
  return OK;
}

/** Resolve the post and the flag, then post the text or open the composer. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  const target = resolveStatusTarget(args, context);
  if (!target.ok) {
    return fail(target.error);
  }
  const flagged = splitLanguage(target.value.rest.trim());
  if (!flagged.ok) {
    return fail(flagged.error);
  }
  const { rest: text, language } = flagged.value;
  if (!wantsComposer(text)) {
    return await send(context, target.value, flagged.value);
  }
  const placed = splitPlacement(text);
  return placed.ok
    ? openComposer(context, target.value, { placement: placed.value.placement, language })
    : fail(placed.error);
}

/** The `/reply` (alias `/r`) definition. */
export const command: CommandDefinition = {
  name: 'reply',
  aliases: ['r'],
  get usage(): string {
    return t('commands.defs.reply.usage');
  },
  get summary(): string {
    return t('commands.defs.reply.summary');
  },
  run: takesPlacement(handle),
  flags: [IN_FLAG, LANG_FLAG],
  bindings: [
    { mode: 'navigation', chord: 'r', args: '{label}', prefill: true },
    { mode: 'navigation', chord: 'Shift+r', args: '' },
  ],
};
