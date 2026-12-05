/**
 * What `/report` does (decisions 6 and 24): resolve the account, and the post
 * a label or the selection names, then open the report dialog. It never sends
 * the report itself: only the dialog's Send does.
 */

import { fail, OK } from './outcome';
import { resolveStatusTarget } from './targets';
import { accountTargetAs } from './targetsAs';
import type { CommandContext, CommandDefinition } from './types';
import { splitFirstWord } from './words';
import type { StoredAccount } from '../accounts/accountStore';
import { t } from '../i18n/translate';
import { REPORT_COMMENT_LIMIT } from '../lib/report';
import { type ReportPost, reportPosts } from '../state/report';
import { accountByKey } from '../state/selectors';
import { activeWindow } from '../windows/model';

/** The post {@link args} points at; none when they name an account by handle. */
function reportedPost(args: string, context: CommandContext): Omit<ReportPost, 'checked'> | null {
  const [word] = splitFirstWord(args);
  const post = resolveStatusTarget(args, context, 'read');
  return word.includes('@') || !post.ok
    ? null
    : { status: post.value.status, origin: post.value.session.origin };
}

/** The run of `/report`, by the window's account or {@link as} another one. */
export function reportRun(as: StoredAccount | null = null): CommandDefinition['run'] {
  return async (args, context) => {
    const target = await accountTargetAs(args, context, as);
    if (!target.ok) {
      return fail(target.error);
    }
    const { account, accountKey, rest } = target.value;
    if (accountByKey(context.state, accountKey)?.accountId === account.id) {
      return fail(t('commands.that_is_you'));
    }
    const posts = reportPosts(context.state, account.url, reportedPost(args, context));
    context.dispatch({
      type: 'report',
      request: {
        windowId: activeWindow(context.windows).id,
        accountKey,
        account,
        posts,
        comment: rest.trim().slice(0, REPORT_COMMENT_LIMIT),
      },
    });
    return OK;
  };
}
