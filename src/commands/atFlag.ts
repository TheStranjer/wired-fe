/**
 * The `--at <time>` of `/post` and `/compose` (decision 25), at the start or
 * the end of their arguments: `--at "2026-12-05 10:00"`, with or without the
 * quotes, or `--at +2h`. A time that cannot be read or is too soon refuses the
 * whole command.
 */

import type { FlagSpec } from './choiceTypes';
import type { CommandContext } from './types';
import { type Result, ok } from '../lib/result';
import { resolveSchedule } from '../state/schedule';

/** `--at <time>`: when the post goes out; the time is free-form, so nothing completes after it. */
export const AT_FLAG: FlagSpec = {
  flag: '--at',
  description: 'commands.flag_choices.at.description',
  detail: 'commands.flag_choices.at.detail',
  values: () => [],
};

/** One time as typed: quoted, a bare date and time, or one word. */
const VALUE = String.raw`("[^"]*"|\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}|\S+)`;
const LEADING = new RegExp(String.raw`^\s*${AT_FLAG.flag}(?:\s+${VALUE})?(?=\s|$)`, 'u');
const TRAILING = new RegExp(String.raw`(?:^|\s)${AT_FLAG.flag}(?:\s+${VALUE})?\s*$`, 'u');

/** The arguments without the flag, trimmed, and the ISO time it named; null without a flag. */
export type Timed = { readonly rest: string; readonly at: string | null };

/** The time {@link word} stands for, without the quotes it may be written in. */
export function unquoted(word: string): string {
  return word.replace(/^"|"$/gu, '');
}

/** {@link args} with its `--at` read as of now. */
export function splitAt(args: string, context: CommandContext): Result<Timed, string> {
  const found = LEADING.exec(args) ?? TRAILING.exec(args);
  if (found === null) {
    return ok({ rest: args.trim(), at: null });
  }
  const rest = `${args.slice(0, found.index)}${args.slice(found.index + found[0].length)}`.trim();
  const clock = { now: context.now(), clockFormat: context.state.settings.clockFormat };
  const time = resolveSchedule(unquoted(found[1] ?? ''), clock);
  return time.ok ? ok({ rest, at: time.value }) : time;
}
