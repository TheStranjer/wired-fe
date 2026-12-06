/**
 * The argument choices of `/desktop` (alias `/d`) and `/mvd` (WFE-482,
 * decisions 6 and 18): `/desktop ` takes a form word, `/mvd <number> ` takes
 * `follow`. Numbers are not completed. Each command's definition declares its
 * function as `choices`; ./argumentProvider turns them into completion.
 */

import { choice } from './argumentChoice';
import type { ArgumentChoice } from './choiceTypes';
import { isDesktopNumber } from './desktopNumber';
import { literals } from '../i18n/messages';
import { t } from '../i18n/translate';

/** The words `/desktop` takes in place of a number, in the order its usage names them. */
const DESKTOP_FORMS: readonly ArgumentChoice[] = [
  choice(
    'list',
    () => t('commands.defs.desktop.choices.list.description'),
    () => t('commands.defs.desktop.choices.list.detail', literals('list')),
  ),
  choice(
    'next',
    () => t('commands.defs.desktop.choices.next.description'),
    () => t('commands.defs.desktop.choices.next.detail', literals('next')),
  ),
  choice(
    'prev',
    () => t('commands.defs.desktop.choices.prev.description'),
    () => t('commands.defs.desktop.choices.prev.detail', literals('prev')),
  ),
  choice(
    'new',
    () => t('commands.defs.desktop.choices.new.description'),
    () => t('commands.defs.desktop.choices.new.detail', literals('new')),
  ),
  choice(
    'close',
    () => t('commands.defs.desktop.choices.close.description'),
    () => t('commands.defs.desktop.choices.close.detail'),
  ),
  choice(
    'prune',
    () => t('commands.defs.desktop.choices.prune.description'),
    () => t('commands.defs.desktop.choices.prune.detail', literals('prune')),
  ),
];

/** The word `/mvd` takes after the desktop number. */
const FOLLOW: readonly ArgumentChoice[] = [
  choice(
    'follow',
    () => t('commands.defs.mvd.choices.follow.description'),
    () => t('commands.defs.mvd.choices.follow.detail'),
  ),
];

/** What `/desktop` takes once the arguments {@link given} are typed: a form word first, then nothing. */
export function desktopChoices(given: readonly string[]): readonly ArgumentChoice[] {
  return given.length === 0 ? DESKTOP_FORMS : [];
}

/** What `/mvd` takes once the arguments {@link given} are typed: `follow` after a desktop number. */
export function mvdChoices(given: readonly string[]): readonly ArgumentChoice[] {
  return given.length === 1 && isDesktopNumber(given[0]) ? FOLLOW : [];
}
