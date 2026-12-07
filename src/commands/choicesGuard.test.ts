/**
 * The registry-wide guard of the argument choices (WFE-487, decision 6): every
 * literal word a command's usage names (`a|b|c`, a subcommand after the
 * command, a form after a bar) is offered by its `choices` or the values of
 * its `--flags`, in some position, so no command can document a word that Tab
 * does not complete. A placeholder spelled like a word (`n|handle`) is named
 * in {@link PLACEHOLDERS}; every choice offered is described in one line.
 */
import { describe, expect, it } from 'vitest';

import { carries } from './available';
import type { ArgumentChoice, ChoiceContext } from './choiceTypes';
import { loadDefinitions } from './definitions';
import type { CommandDefinition } from './types';
import { WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { accountOn, signedInOn } from '../test/backendSessions';
import { usageWords } from '../test/usageWords';
import type { WindowRef } from '../windows/model';

/**
 * The words a usage line spells that are placeholders for what the reader
 * types, not words to type; one line each, with the command it stands in.
 */
const PLACEHOLDERS: ReadonlySet<string> = new Set([
  'code', // /lang [code|name|auto]: a language code, which the language provider completes
  'email', // /forgot <email|nick>: the address or nickname of the account
  'handle', // /account, /postas: <n|handle>, an account the account list completes
  'id', // /list <title|id>: a list's title or its id
  'n', // /account, /postas: <n|handle>, an account's number
  'name', // /lang [code|name|auto]: a language's own name
  'nick', // /forgot <email|nick>: the address or nickname of the account
  'title', // /list <title|id>: a list's title, which the list provider completes
  'topic', // /help [command | topic]: a command name, which the command provider completes
  'url', // /open [label | url]: a link the reader pastes
]);

/** How many arguments deep a form can go before its words are the reader's own. */
const DEPTH = 2;

/** A word that stands for what the reader types, to reach the choices after it. */
const FILLER = '1';

/** A Wired with every feature, signed in, with a notifications window in front. */
const CONTEXT: ChoiceContext = (() => {
  const account = accountOn('https://wired.example', 'lain');
  const ref: WindowRef = { kind: 'notifications', accountKey: account.key, target: null };
  const state = [
    ...signedInOn(account, WIRED_CAPABILITIES),
    { type: 'windows', action: { type: 'open', ref, title: 'notifs' } } as const,
  ].reduce(appReducer, initialAppState());
  return { capabilities: WIRED_CAPABILITIES, state };
})();

/** Every definition of the registry, as the app loads them. */
const DEFINITIONS: readonly CommandDefinition[] = (() => {
  const loaded = loadDefinitions();
  if (!loaded.ok) {
    throw new Error(loaded.error);
  }
  return loaded.value;
})();

/** The definition of `/`{@link name}. */
function named(name: string): CommandDefinition {
  const found = DEFINITIONS.find((definition) => definition.name === name);
  if (found === undefined) {
    throw new Error(`no command /${name}`);
  }
  return found;
}

/** What {@link definition}'s `choices` offer after the arguments {@link given}, on the backend of {@link CONTEXT}. */
function after(definition: CommandDefinition, given: readonly string[]): readonly ArgumentChoice[] {
  return (definition.choices?.(given, CONTEXT) ?? []).filter((one) =>
    carries(one.requires, CONTEXT.capabilities),
  );
}

/** Every choice {@link definition} offers in any position up to {@link DEPTH} arguments in. */
function offered(definition: CommandDefinition): readonly ArgumentChoice[] {
  const found: ArgumentChoice[] = [];
  const visit = (given: readonly string[]): void => {
    const here = after(definition, given);
    found.push(...here);
    if (given.length < DEPTH) {
      for (const word of [FILLER, ...here.map((one) => one.word)]) {
        visit([...given, word]);
      }
    }
  };
  visit([]);
  return found;
}

/** The words {@link definition}'s `--flags` take after them. */
function flagWords(definition: CommandDefinition): readonly string[] {
  return (definition.flags ?? []).flatMap((spec) =>
    (spec.values?.(CONTEXT) ?? []).map((one) => one.word),
  );
}

/** The usage lines of {@link definition}: the one for any backend, and the one for {@link CONTEXT}'s. */
function usages(definition: CommandDefinition): readonly string[] {
  const own = definition.usageFor?.(CONTEXT.capabilities);
  return own === undefined ? [definition.usage] : [definition.usage, own];
}

/** The literal words of {@link definition}'s usage lines. */
function wordsOf(definition: CommandDefinition): readonly string[] {
  return [...new Set(usages(definition).flatMap(usageWords))];
}

/** The words of {@link definition}'s usage that nothing offers, placeholders left out. */
function unoffered(definition: CommandDefinition): readonly string[] {
  const has = new Set([...offered(definition).map((one) => one.word), ...flagWords(definition)]);
  return wordsOf(definition).filter((word) => !has.has(word) && !PLACEHOLDERS.has(word));
}

describe('the usage of every command', () => {
  it.each(DEFINITIONS.map((definition) => [definition.name, definition] as const))(
    'has its words offered by /%s',
    (_name, definition) => {
      expect(unoffered(definition)).toStrictEqual([]);
    },
  );

  it('reads the registry, not an empty folder', () => {
    expect(DEFINITIONS.length).toBeGreaterThan(50);
    expect(DEFINITIONS.flatMap(wordsOf)).toContain('fallback');
  });

  it('is caught when a word is not offered', () => {
    const shortened: CommandDefinition = { ...named('win'), choices: () => [] };

    expect(unoffered(shortened)).toStrictEqual(['next', 'prev', 'move', 'list']);
  });

  it('names no placeholder that no usage spells', () => {
    const spelled = new Set(DEFINITIONS.flatMap(wordsOf));

    expect([...PLACEHOLDERS].filter((word) => !spelled.has(word))).toStrictEqual([]);
  });
});

describe('the choices of every command', () => {
  it.each(
    DEFINITIONS.filter((definition) => definition.choices !== undefined).map(
      (d) => [d.name, d] as const,
    ),
  )('describe each word of /%s in a line', (_name, definition) => {
    const words = offered(definition);

    expect(words.length).toBeGreaterThan(0);

    for (const one of words) {
      expect(one.description).toMatch(/^[^\n]*\S[^\n]*$/u);
    }
  });
});
