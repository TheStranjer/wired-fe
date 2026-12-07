/**
 * `/win` (decision 6): jump to a window by number, cycle through the list,
 * reorder the active window and print the whole list, IRC-buffer style
 * (AGENTS.md "Windows, like IRC buffers"). Numbers are 1-based, as the status
 * line shows them. Window 1 is the status window: it never moves and nothing
 * moves into its place. The reducer next door performs every change; this
 * command only reads the list and hands the matching action over.
 */

import { t } from '../../i18n/translate';
import { wordsOf } from '../../lib/words';
import { STATUS_WINDOW_ID, activeWindow, type WindowState } from '../../windows/model';
import type { CommandBinding } from '../bindingTypes';
import { OK, fail, syncRun } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';
import { winChoices } from '../windowChoices';

/** Every form of the command: /help shows it, a bad argument echoes it. */
function usage(): string {
  return t('commands.defs.win.usage');
}

/** The argument text matched none of the command's forms. */
function usageError(): CommandOutcome {
  return fail(t('commands.defs.win.usage_error', { usage: usage() }));
}

/** The digits whose bare N binding jumps straight to window N in navigation mode. */
const WINDOW_DIGITS: readonly string[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * The default bindings (AGENTS.md "Two hotkey modes"): bare digits jump in
 * navigation mode, `0` standing for window 10 (Alt+digits belong to `/desktop`,
 * decision 18); arrows and `h`/`l` cycle, in navigation mode bare and in
 * insert mode under Alt.
 */
const BINDINGS: readonly CommandBinding[] = [
  ...WINDOW_DIGITS.map((digit): CommandBinding => ({
    mode: 'navigation',
    chord: digit,
    args: digit,
  })),
  { mode: 'navigation', chord: '0', args: '10' },
  { mode: 'insert', chord: 'Alt+ArrowLeft', args: 'prev' },
  { mode: 'insert', chord: 'Alt+ArrowRight', args: 'next' },
  { mode: 'navigation', chord: 'ArrowLeft', args: 'prev' },
  { mode: 'navigation', chord: 'ArrowRight', args: 'next' },
  { mode: 'navigation', chord: 'h', args: 'prev' },
  { mode: 'navigation', chord: 'l', args: 'next' },
];

/** The positive integer `text` spells, or null when it spells none. */
function positiveInteger(text: string | undefined): number | null {
  if (text === undefined || !/^\d+$/u.test(text)) {
    return null;
  }
  const value = Number(text);
  return value >= 1 ? value : null;
}

/** Jump to window `number`; a list too short to have it is the refusal. */
function activate(context: CommandContext, number: number): CommandOutcome {
  if (number > context.windows.windows.length) {
    return fail(t('commands.defs.win.no_window', { number: String(number) }));
  }
  context.dispatchWindows({ type: 'activateNumber', number });
  return OK;
}

/** Step to the next or previous window; the reducer wraps at both ends. */
function cycle(context: CommandContext, direction: 'next' | 'previous'): CommandOutcome {
  context.dispatchWindows({ type: direction });
  return OK;
}

/** Move the active window to slot `toNumber`; slot 1 is the status window's. */
function move(context: CommandContext, word: string | undefined): CommandOutcome {
  const toNumber = positiveInteger(word);
  if (toNumber === null) {
    return usageError();
  }
  const { id } = activeWindow(context.windows);
  if (id === STATUS_WINDOW_ID || toNumber < 2 || toNumber > context.windows.windows.length) {
    return fail(t('commands.defs.win.cannot_move'));
  }
  context.dispatchWindows({ type: 'move', id, toNumber });
  return OK;
}

/** One listing line: marker, number, title, then unread and highlight tags. */
function listLine(win: WindowState, number: number, active: boolean): string {
  const marker = active ? '>' : ' ';
  const unread = win.unread > 0 ? t('commands.defs.win.unread', { count: win.unread }) : '';
  const highlighted = win.highlight ? ' *' : '';
  return `${marker} ${String(number)}: ${win.title}${unread}${highlighted}`;
}

/** Print one line per window, leading `>` on the active one. */
function list(context: CommandContext): CommandOutcome {
  const { windows, activeId } = context.windows;
  for (const [index, win] of windows.entries()) {
    context.print(listLine(win, index + 1, win.id === activeId));
  }
  return OK;
}

/** Read the argument words and do the one thing they ask for. */
function handle(args: string, context: CommandContext): CommandOutcome {
  const [word, second] = wordsOf(args);
  if (word === undefined || word === 'list') {
    return list(context);
  }
  const number = positiveInteger(word);
  if (number !== null) {
    return activate(context, number);
  }
  if (word === 'next') {
    return cycle(context, 'next');
  }
  if (word === 'prev' || word === 'previous') {
    return cycle(context, 'previous');
  }
  if (word === 'move') {
    return move(context, second);
  }
  return usageError();
}

/** The `/win` (aliases `/w`, `/window`) definition. */
export const command: CommandDefinition = {
  name: 'win',
  aliases: ['w', 'window'],
  get usage(): string {
    return usage();
  },
  get summary(): string {
    return t('commands.defs.win.summary');
  },
  run: syncRun(handle),
  bindings: BINDINGS,
  choices: winChoices,
};
