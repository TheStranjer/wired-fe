/**
 * `/help` (decision 6): the command list, the details of one command and the
 * topic pages, generated from the registry so every command documents itself
 * by being defined. No argument prints one line per command in registry order
 * and the topic names; one argument (a leading slash allowed and ignored, any
 * case, matched against names and aliases) prints that command's usage,
 * summary, aliases and keys (the effective keymap, rebinds included), except that a topic name typed without a
 * slash (`/help layout`, `/help sync`) prints the topic: its lines and
 * the commands it covers (helpTopics.ts). Words beyond the first are ignored.
 * Only the commands the active account's backend can do are listed (WFE-172);
 * asking about one it cannot do says why.
 */

import { t } from '../../i18n/translate';
import { unavailableRefusal } from '../available';
import { commandDetailLines } from '../commandDetail';
import { helpChoices } from '../helpChoices';
import { HELP_TOPICS, type HelpTopic, lookupTopic } from '../helpTopics';
import { OK, fail, syncRun } from '../outcome';
import { lookupCommand } from '../registry';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The first whitespace-separated word of {@link args}; undefined when there is none. */
function firstWord(args: string): string | undefined {
  const [word = ''] = args.trim().split(/\s+/u);
  return word === '' ? undefined : word;
}

/** Print the header, one line per command in registry order, then the footer. */
function listAll(context: CommandContext): CommandOutcome {
  context.print(t('commands.defs.help.header'));
  for (const definition of context.registry.commands) {
    context.print(`  /${definition.name} — ${definition.summary}`);
  }
  context.print(t('commands.defs.help.footer'));
  const topics = HELP_TOPICS.map((topic) => topic.name).join(', ');
  context.print(t('commands.defs.help.topics', { topics }));
  return OK;
}

/** Print {@link topic}'s lines, then one line per covered command this backend has. */
function showTopic(topic: HelpTopic, context: CommandContext): CommandOutcome {
  for (const line of topic.lines) {
    context.print(line);
  }
  for (const name of topic.commands) {
    const definition = lookupCommand(context.registry, name);
    if (definition !== undefined) {
      context.print(`  /${definition.name} — ${definition.summary}`);
    }
  }
  context.print(t('commands.defs.help.footer'));
  return OK;
}

/** Print one command's detail block (./commandDetail): usage, summary, then aliases and the keys now bound. */
function showDetails(definition: CommandDefinition, context: CommandContext): CommandOutcome {
  for (const line of commandDetailLines(definition, context.keys.keymap)) {
    context.print(line);
  }
  return OK;
}

/** Do what one argument text asks: list every command, or detail exactly one. */
function handle(args: string, context: CommandContext): CommandOutcome {
  const word = firstWord(args);
  if (word === undefined) {
    return listAll(context);
  }
  const topic = lookupTopic(word.toLowerCase());
  if (topic !== undefined) {
    return showTopic(topic, context);
  }
  const subject = word.startsWith('/') ? word.slice(1) : word;
  const definition = lookupCommand(context.registry, subject.toLowerCase());
  if (definition === undefined) {
    return fail(
      unavailableRefusal(context, subject.toLowerCase()) ??
        t('commands.defs.help.no_such_command', { subject }),
    );
  }
  return showDetails(definition, context);
}

/** The `/help` (alias `/h`) definition. */
export const command: CommandDefinition = {
  name: 'help',
  aliases: ['h'],
  get usage(): string {
    return t('commands.defs.help.usage');
  },
  get summary(): string {
    return t('commands.defs.help.summary');
  },
  run: syncRun(handle),
  bindings: [{ mode: 'navigation', chord: '?', args: '' }],
  choices: helpChoices,
};
