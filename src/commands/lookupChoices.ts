/**
 * The argument choices of `/whois` (aliases `/wi`, `/profile`) and `/who`
 * (WFE-486, decision 6). `/whois [target] posts|replies|media` takes a tab
 * after the optional target, and `edit` alone as its first word; `/who [label]
 * favs|boosts|reactions` takes a list after the optional label, `reactions`
 * only on a backend with `emojiReactions`. The target and the label are the
 * reader's (a handle or a post label), so they are not completed here. The
 * definitions declare {@link whoisChoices} and {@link whoChoices} as `choices`;
 * ./argumentProvider turns them into completion.
 */

import { messageChoice } from './argumentChoice';
import type { ArgumentChoice } from './choiceTypes';
import { EDIT_WORD } from './editProfile';
import { literals } from '../i18n/messages';
import { PROFILE_TABS } from '../lib/profileTab';

/** The tabs of a profile window, in the order the tab row shows them. */
const TABS: readonly ArgumentChoice[] = [
  messageChoice('posts', { description: 'commands.defs.whois.choices.posts.description' }),
  messageChoice('replies', { description: 'commands.defs.whois.choices.replies.description' }),
  messageChoice('media', { description: 'commands.defs.whois.choices.media.description' }),
];

/** The word that opens the editor of your own profile. */
const EDIT: ArgumentChoice = messageChoice(
  EDIT_WORD,
  {
    description: 'commands.defs.whois.choices.edit.description',
    detail: 'commands.defs.whois.choices.edit.detail',
  },
  literals(EDIT_WORD),
);

/** The lists of an engagement window, in the order the usage names them. */
const LISTS: readonly ArgumentChoice[] = [
  messageChoice('favs', { description: 'commands.defs.who.choices.favs.description' }),
  messageChoice('boosts', { description: 'commands.defs.who.choices.boosts.description' }),
  messageChoice('reactions', {
    description: 'commands.defs.who.choices.reactions.description',
    detail: 'commands.defs.who.choices.reactions.detail',
    requires: 'emojiReactions',
  }),
];

/** Whether {@link word} already is a tab, so nothing more follows it. */
function isTab(word: string | undefined): boolean {
  return PROFILE_TABS.some((tab) => tab === word);
}

/**
 * What `/whois` takes once the arguments {@link given} are typed: `edit` or a
 * tab first (the first word may be a target instead), a tab after a target,
 * and nothing after a tab.
 */
export function whoisChoices(given: readonly string[]): readonly ArgumentChoice[] {
  if (given.length === 0) {
    return [EDIT, ...TABS];
  }
  return given.length === 1 && !isTab(given[0]) && given[0] !== EDIT_WORD ? TABS : [];
}

/**
 * What `/who` takes once the arguments {@link given} are typed: a list first
 * (the first word may be a label instead), a list after a label, and nothing
 * after a list.
 */
export function whoChoices(given: readonly string[]): readonly ArgumentChoice[] {
  const [first] = given;
  return given.length === 0 || (given.length === 1 && !LISTS.some((list) => list.word === first))
    ? LISTS
    : [];
}
