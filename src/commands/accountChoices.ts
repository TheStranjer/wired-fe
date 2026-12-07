/**
 * The argument choices of `/account` (aliases `/acc`, `/accounts`) and
 * `/postas` (WFE-486, decisions 6 and 8). `/account ` takes a subcommand, and
 * `switch` and `logout` then take one of the signed-in accounts; `/postas `
 * takes one too. An account is offered twice, by its 1-based number and by its
 * handle without the `@` (which another provider would claim), the way
 * `findAccount` (../accounts/findAccount) reads them; each row says which
 * account it is and marks the active one. The definitions declare
 * {@link accountCommandChoices} and {@link postasChoices} as `choices`;
 * ./argumentProvider turns them into completion.
 */

import { messageChoice } from './argumentChoice';
import type { ArgumentChoice, ChoiceContext } from './choiceTypes';
import { literals } from '../i18n/messages';

/** The subcommands that take an account after them. */
const TAKES_ACCOUNT: readonly string[] = ['switch', 'logout'];

/** The subcommands, in the order the usage names them. */
const SUBCOMMANDS: readonly ArgumentChoice[] = [
  messageChoice('list', { description: 'commands.defs.account.choices.list.description' }),
  messageChoice(
    'switch',
    {
      description: 'commands.defs.account.choices.switch.description',
      detail: 'commands.defs.account.choices.switch.detail',
    },
    literals('switch'),
  ),
  messageChoice('next', { description: 'commands.defs.account.choices.next.description' }),
  messageChoice(
    'logout',
    {
      description: 'commands.defs.account.choices.logout.description',
      detail: 'commands.defs.account.choices.logout.detail',
    },
    literals('logout'),
  ),
];

/** Every signed-in account, by its number and by its handle, the active one marked. */
function accountChoices(context: ChoiceContext): readonly ArgumentChoice[] {
  const { accounts, activeAccountKey } = context.state;
  return accounts.flatMap((account, index) => {
    const values = {
      number: index + 1,
      handle: account.handle,
      active: String(account.key === activeAccountKey),
    };
    return [
      messageChoice(String(index + 1), { description: 'commands.account_choices.number' }, values),
      messageChoice(account.handle, { description: 'commands.account_choices.handle' }, values),
    ];
  });
}

/**
 * What `/account` takes once the arguments {@link given} are typed: a
 * subcommand first, an account after `switch` or `logout`, then nothing.
 */
export function accountCommandChoices(
  given: readonly string[],
  context: ChoiceContext,
): readonly ArgumentChoice[] {
  if (given.length === 0) {
    return SUBCOMMANDS;
  }
  const takes = given.length === 1 && TAKES_ACCOUNT.some((word) => word === given[0]);
  return takes ? accountChoices(context) : [];
}

/** What `/postas` takes once the arguments {@link given} are typed (its flags aside): an account, then nothing. */
export function postasChoices(
  given: readonly string[],
  context: ChoiceContext,
): readonly ArgumentChoice[] {
  return given.length === 0 ? accountChoices(context) : [];
}
