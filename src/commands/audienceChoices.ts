/**
 * The argument choices of `/vis` (alias `/visibility`; WFE-486, decisions 5
 * and 6): the first argument is an audience, `local` only on a backend with
 * `localOnlyPosts`, the same rule that decides which words its usage lists
 * (../capabilities/visibilities). Text after the audience is not completed.
 * The command's definition declares {@link visChoices} as `choices`;
 * ./argumentProvider turns it into completion.
 */

import { messageChoice } from './argumentChoice';
import type { ArgumentChoice } from './choiceTypes';
import { literals } from '../i18n/messages';

/** The audiences, in the order the usage names them. */
const AUDIENCES: readonly ArgumentChoice[] = [
  messageChoice('public', { description: 'commands.defs.vis.choices.public.description' }),
  messageChoice('unlisted', {
    description: 'commands.defs.vis.choices.unlisted.description',
    detail: 'commands.defs.vis.choices.unlisted.detail',
  }),
  messageChoice(
    'private',
    {
      description: 'commands.defs.vis.choices.private.description',
      detail: 'commands.defs.vis.choices.private.detail',
    },
    literals('followers'),
  ),
  messageChoice('direct', { description: 'commands.defs.vis.choices.direct.description' }),
  messageChoice('local', {
    description: 'commands.defs.vis.choices.local.description',
    detail: 'commands.defs.vis.choices.local.detail',
    requires: 'localOnlyPosts',
  }),
];

/** What `/vis` takes once the arguments {@link given} are typed: an audience first, then free text. */
export function visChoices(given: readonly string[]): readonly ArgumentChoice[] {
  return given.length === 0 ? AUDIENCES : [];
}
