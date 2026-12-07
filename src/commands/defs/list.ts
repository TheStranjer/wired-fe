/**
 * `/list` (decision 6): one list's timeline by title or id, and the list's
 * housekeeping — `new`, `rename`, `delete`, and `add` and `remove` of members.
 * `open <list>` opens a list whose title is a subcommand word. `--in` places
 * the window it opens, and `/as` runs any form of it as another account. The
 * subcommands are in src/commands/listManage and src/commands/listMembership.
 */
import { t } from '../../i18n/translate';
import { listUsage } from '../listContext';
import { REPLIES_FLAG, listDelete, listNew, listOpen, listRename } from '../listManage';
import { listMembership } from '../listMembership';
import { listChoices } from '../listWords';
import { placedRun } from '../openWindowRun';
import { IN_FLAG } from '../placementFlag';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';
import { splitFirstWord } from '../words';

/** What one subcommand does with the text after it. */
type Subcommand = (text: string, context: CommandContext) => Promise<CommandOutcome>;

/** The subcommands by the word that names them. */
const SUBCOMMANDS: ReadonlyMap<string, Subcommand> = new Map<string, Subcommand>([
  ['open', listOpen],
  ['new', listNew],
  ['rename', listRename],
  ['delete', listDelete],
  ['add', listMembership('add')],
  ['remove', listMembership('remove')],
]);

/** Run the subcommand the first word names; a first word that names none starts a list to open. */
async function handle(args: string, context: CommandContext): Promise<CommandOutcome> {
  const [first, rest] = splitFirstWord(args);
  if (first === '') {
    return listUsage('<title|id>');
  }
  const sub = SUBCOMMANDS.get(first.toLowerCase());
  return sub === undefined ? await listOpen(args.trim(), context) : await sub(rest, context);
}

/** {@link handle} with `--in` placing the window it opens. */
const run = placedRun(handle);

/** The `/list` definition. */
export const command: CommandDefinition = {
  name: 'list',
  get usage(): string {
    return t('commands.defs.list.usage');
  },
  get summary(): string {
    return t('commands.defs.list.summary');
  },
  run,
  flags: [IN_FLAG, REPLIES_FLAG],
  runAs: async (account, args, context) =>
    await run(args, { ...context, asAccountKey: account.key }),
  choices: listChoices,
};
