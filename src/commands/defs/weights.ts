/**
 * `/weights [reset | <name> <value>]` (decision 6, decision 28): read or
 * change how much each signal counts in the account's Connected ranking. It
 * acts as the posting account, whose instance must carry `connectedTimeline`;
 * `/as <account> /weights` acts as another. A name or value that cannot be
 * sent is refused without a request. It takes words, so it has no hotkey, and
 * like `/set` the command line is its way in.
 */

import type { StoredAccount } from '../../accounts/accountStore';
import { getWeights, putWeights } from '../../api/endpoints/connectedWeights';
import { type ApiError, describeApiError } from '../../api/errors';
import {
  type ConnectedWeights,
  WEIGHT_NAMES,
  type WeightName,
} from '../../api/schemas/connectedWeights';
import type { ApiSession } from '../../api/session';
import { requireFeature } from '../../capabilities/requireFeature';
import { t } from '../../i18n/translate';
import type { Result } from '../../lib/result';
import {
  DEFAULT_WEIGHTS,
  WEIGHT_RANGES,
  type WeightProblem,
  parseWeight,
} from '../../state/connectedWeightRules';
import { postingAccount } from '../../state/postingAccount';
import { activeAccount } from '../../state/selectors';
import { activeWindow } from '../../windows/model';
import { type ChoiceRow, firstChoices, rowChoices } from '../choiceRows';
import { NOT_LOGGED_IN, OK, fail } from '../outcome';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';
import { splitFirstWord } from '../words';

/** The session the command acts with, and where it prints. */
type Acting = { readonly session: ApiSession; readonly context: CommandContext };

/** One line per weight the server sent, in the order of the names. */
function weightLines(weights: ConnectedWeights): readonly string[] {
  return WEIGHT_NAMES.flatMap((name) => {
    const value = weights[name];
    if (value === null) {
      return [];
    }
    const [min, max] = WEIGHT_RANGES[name];
    const shown = { name, value: String(value), min: String(min), max: String(max) };
    return [t('commands.defs.weights.line', shown)];
  });
}

/** Print what {@link said} makes of a good answer, or fail with why there is none. */
function report(
  answer: Result<ConnectedWeights, ApiError>,
  context: CommandContext,
  said: (weights: ConnectedWeights) => readonly string[],
): CommandOutcome {
  if (!answer.ok) {
    const error = describeApiError(answer.error);
    return fail(t('commands.defs.weights.failed', { error }));
  }
  for (const line of said(answer.value)) {
    context.print(line);
  }
  return OK;
}

/** Why {@link name} cannot be set to {@link value}. */
function refusal(problem: WeightProblem, name: string, value: string): string {
  switch (problem) {
    case 'unknownName':
      return t('commands.defs.weights.unknown_name', { name });
    case 'notANumber':
      return t('commands.defs.weights.not_a_number', { value });
    case 'outOfRange': {
      // Only a known name has a range to be outside of.
      const [min, max] = WEIGHT_RANGES[name as WeightName];
      const range = { name, min: String(min), max: String(max) };
      return t('commands.defs.weights.out_of_range', range);
    }
  }
}

/** `<name> <value>`. */
async function setWeight(
  name: string,
  value: string,
  { session, context }: Acting,
): Promise<CommandOutcome> {
  const parsed = parseWeight(name, value);
  if (!parsed.ok) {
    return fail(refusal(parsed.error, name, value));
  }
  const sent = parsed.value;
  const answer = await putWeights(session, { [sent.name]: sent.value });
  return report(answer, context, () => [
    t('commands.defs.weights.set', { name: sent.name, value: String(sent.value) }),
  ]);
}

/** `reset`. */
async function resetWeights({ session, context }: Acting): Promise<CommandOutcome> {
  const answer = await putWeights(session, DEFAULT_WEIGHTS);
  return report(answer, context, () => [t('commands.defs.weights.reset_done')]);
}

/** The words matched none of the command's forms. */
function usageError(): CommandOutcome {
  return fail(t('commands.defs.weights.usage'));
}

/** Run the form in {@link args} as {@link acting}. */
async function dispatchWords(args: string, acting: Acting): Promise<CommandOutcome> {
  const [first, rest] = splitFirstWord(args);
  const [value, extra] = splitFirstWord(rest);
  if (first === '') {
    return report(await getWeights(acting.session), acting.context, weightLines);
  }
  if (first === 'reset') {
    return rest === '' ? await resetWeights(acting) : usageError();
  }
  return value === '' || extra !== '' ? usageError() : await setWeight(first, value, acting);
}

/** Who the command acts as without `/as`: who the focused window posts as, else the active one. */
function posting(context: CommandContext): StoredAccount | null {
  const win = activeWindow(context.windows);
  return postingAccount(context.state, win)?.account ?? activeAccount(context.state);
}

/** The run of `/weights`, by itself or {@link as} another account. */
function weightsRun(as: StoredAccount | null = null): CommandDefinition['run'] {
  return async (args, context) => {
    const account = as ?? posting(context);
    if (account === null) {
      return NOT_LOGGED_IN;
    }
    const gate = requireFeature(context, account.key, 'connectedTimeline');
    if (!gate.ok) {
      return fail(gate.error);
    }
    const session = { origin: account.origin, token: account.token };
    return await dispatchWords(args, { session, context });
  };
}

/** The words the first argument takes: `reset`, then every weight. */
const FIRST_WORDS: readonly ChoiceRow[] = (['reset', ...WEIGHT_NAMES] as const).map(
  (word) => [word, `commands.defs.weights.choices.${word}.description`] as const,
);

/** The `/weights` definition. */
export const command: CommandDefinition = {
  name: 'weights',
  get usage(): string {
    return t('commands.defs.weights.usage');
  },
  get summary(): string {
    return t('commands.defs.weights.summary');
  },
  run: weightsRun(),
  runAs: async (account, args, context) => await weightsRun(account)(args, context),
  requires: 'connectedTimeline',
  choices: firstChoices(rowChoices(FIRST_WORDS)),
};
