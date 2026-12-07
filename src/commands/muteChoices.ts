/**
 * The argument choices of `/mute` (WFE-486, decision 6): after the optional
 * target comes a duration. The parser (./accountToggle `parseMuteDuration`)
 * takes any whole number of minutes, hours or days, so these are the presets
 * the mute dialog also offers (ui/MuteDurations) plus a week; each is spelled
 * as the parser reads it. The target is a handle or a post label, which is
 * the reader's to type. The definition declares {@link muteChoices} as
 * `choices`; ./argumentProvider turns it into completion.
 */

import { parseMuteDuration } from './accountToggle';
import { choice } from './argumentChoice';
import type { ArgumentChoice } from './choiceTypes';
import { t } from '../i18n/translate';

/** The presets: the word the parser reads, and how long it mutes for. */
const PRESETS: readonly (readonly [word: string, span: () => string])[] = [
  ['30m', () => t('ui.mute_durations.minutes', { count: 30 })],
  ['1h', () => t('ui.mute_durations.hours', { count: 1 })],
  ['6h', () => t('ui.mute_durations.hours', { count: 6 })],
  ['1d', () => t('ui.mute_durations.days', { count: 1 })],
  ['7d', () => t('ui.mute_durations.days', { count: 7 })],
];

/** The presets as choices, each saying what it mutes for and how to type another length. */
const DURATIONS: readonly ArgumentChoice[] = PRESETS.map(([word, span]) =>
  choice(
    word,
    () => t('commands.defs.mute.choices.description', { span: span() }),
    () => t('commands.defs.mute.choices.detail'),
  ),
);

/**
 * What `/mute` takes once the arguments {@link given} are typed: a duration
 * first (the target may be left out) or after the target, and nothing after
 * a duration.
 */
export function muteChoices(given: readonly string[]): readonly ArgumentChoice[] {
  const [first = ''] = given;
  const done = given.length > 1 || (given.length === 1 && parseMuteDuration(first).ok);
  return done ? [] : DURATIONS;
}
