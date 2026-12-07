/**
 * The types of declared argument choices (WFE-482, decision 6): what a
 * command's `choices` returns and what it may read. They live apart from
 * ./types so that module stays small.
 */

import type { Capabilities, FeatureFlag } from '../capabilities/capabilities';
import type { MessageKey } from '../i18n/messages';
import type { AppState } from '../state/appState';

/**
 * What a command's {@link CommandDefinition.choices} may read to decide which
 * choices exist: the capabilities of the active account's backend (null while
 * unknown or nobody is signed in) and the app state, for lists that depend on
 * it (feeds, lists, accounts). Read only; never keep it between calls.
 */
export type ChoiceContext = {
  readonly capabilities: Capabilities | null;
  readonly state: AppState;
};

/**
 * One word an argument may take, as a command declares it (decision 6).
 * {@link description} (one line) and {@link detail} (the tooltip) are
 * translated text, so declare them as getters or build them with
 * `choice()` (./argumentChoice): never call `t()` where the module loads.
 */
export type ArgumentChoice = {
  /** What the argument is completed to. */
  readonly word: string;
  /** One line about it. */
  readonly description: string;
  /** More about it than one line; absent for none. */
  readonly detail?: string;
  /** Flags the backend must all carry for the choice to be offered; absent: any backend. */
  readonly requires?: FeatureFlag | readonly FeatureFlag[];
};

/**
 * One `--flag` a command's parser reads (WFE-485, decision 6). The parser
 * module exports it and builds its pattern from {@link flag}, and the command
 * lists it in `flags`, so the list the completion offers is the list the parser
 * accepts. {@link description} and {@link detail} are catalog keys, read when
 * shown, never text.
 */
export type FlagSpec = {
  /** The flag as typed, with its dashes: `--in`. */
  readonly flag: string;
  /** The catalog message that says in one line what the flag does. */
  readonly description: MessageKey;
  /** The catalog message of its tooltip; absent for none. */
  readonly detail?: MessageKey;
  /**
   * The words the flag takes after it; absent for a switch that takes none.
   * Return nothing for a value that is free-form (a time, a number).
   */
  readonly values?: (context: ChoiceContext) => readonly ArgumentChoice[];
};

/**
 * What a command's `choices` is (WFE-482): every word an argument may take
 * after the argument words {@link given} before the current one; the provider
 * filters them by what is typed.
 */
export type ArgumentChoices = (
  given: readonly string[],
  context: ChoiceContext,
) => readonly ArgumentChoice[];
