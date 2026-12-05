/**
 * `/show [label]` (decisions 6 and 15, navigation `s`, and Enter on a collapsed
 * post): open a post the reader's filters collapsed, or collapse it again. A
 * label names a post of the active window's scrollback; without one the
 * navigation selection stands. It only changes what is on screen, so it works
 * in a signed-out window too.
 */

import { t } from '../../i18n/translate';
import type { Buffer, LineData } from '../../state/buffer';
import { statusForLabel, statusOfLine } from '../../state/bufferSelection';
import { lineVerdict } from '../../state/filterContext';
import { shownKey } from '../../state/filterState';
import { activeBuffer } from '../../state/selectors';
import { activeWindow } from '../../windows/model';
import { OK, fail, syncRun } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The line {@link label} names, or the selected one for no label; undefined for none. */
function lineNamed(buffer: Buffer, label: string): LineData | undefined {
  if (label === '') {
    return buffer.lines.find((line) => line.key === buffer.selectedKey);
  }
  const status = statusForLabel(buffer, label);
  return status === null
    ? undefined
    : buffer.lines.find((line) => statusOfLine(line)?.id === status.id);
}

/** Why there is no post to open. */
function missing(label: string): CommandOutcome {
  return fail(
    label === '' ? t('commands.select_post_first') : t('commands.no_post_here', { label }),
  );
}

/** Open or close the filtered post the argument names. */
function handle(args: string, context: CommandContext): CommandOutcome {
  const label = args.trim();
  const line = lineNamed(activeBuffer(context.state), label);
  const status = line === undefined ? null : statusOfLine(line);
  if (line === undefined || status === null) {
    return missing(label);
  }
  const { id } = activeWindow(context.state.windows);
  const verdict = lineVerdict(context.state, id, { lineKey: line.key, status });
  if (verdict === null || verdict.titles.length === 0) {
    return fail(t('commands.defs.show.not_filtered'));
  }
  context.dispatch({ type: 'toggleFiltered', key: shownKey(status) });
  return OK;
}

/** The `/show` definition. */
export const command: CommandDefinition = {
  name: 'show',
  get usage(): string {
    return t('commands.defs.show.usage');
  },
  get summary(): string {
    return t('commands.defs.show.summary');
  },
  run: syncRun(handle),
  bindings: [{ mode: 'navigation', chord: 's', args: '' }],
};
