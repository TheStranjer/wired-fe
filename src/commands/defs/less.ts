/**
 * `/less [label]` (decisions 6 and 28): tell the Connected ranking to show
 * fewer posts like one. A leading label or the navigation selection names the
 * post and a boost names its original. Once the server has taken it, the post
 * leaves every `connected` window. `Shift+z` in navigation mode runs it on the
 * selected post, and a card's `⋯` menu offers it in a `connected` window. The
 * server accepts any visible post, so the command works in any window.
 */

import { showLess } from '../../api/endpoints/connected';
import { describeApiError } from '../../api/errors';
import { t } from '../../i18n/translate';
import { OK, fail } from '../outcome';
import { resolveStatusTarget } from '../targets';
import type { CommandDefinition } from '../types';

/** Send the named or selected post to the server as one to show less like. */
const run: CommandDefinition['run'] = async (args, context) => {
  const target = resolveStatusTarget(args, context);
  if (!target.ok) {
    return fail(target.error);
  }
  const { session, status } = target.value;
  const answered = await showLess(session, status.id);
  if (!answered.ok) {
    return fail(t('commands.defs.less.failed', { error: describeApiError(answered.error) }));
  }
  context.dispatch({ type: 'showLess', statusId: status.id });
  context.print(t('commands.defs.less.done'));
  return OK;
};

/** The `/less` definition. */
export const command: CommandDefinition = {
  name: 'less',
  get usage(): string {
    return t('commands.defs.less.usage');
  },
  get summary(): string {
    return t('commands.defs.less.summary');
  },
  requires: 'connectedTimeline',
  run,
  bindings: [{ mode: 'navigation', chord: 'Shift+z', args: '' }],
};
