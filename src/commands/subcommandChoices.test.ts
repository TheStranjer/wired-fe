/**
 * Tests for the argument choices of `/feed`, `/list` and `/lang` (WFE-487):
 * the words their providers complete first are also the `choices` of the
 * commands, and the rows the providers show are the ones the choices describe.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { type Provider, startCompletion } from './complete';
import { command as feed } from './defs/feed';
import { command as lang } from './defs/lang';
import { command as list } from './defs/list';
import { FEED_SUBCOMMANDS } from './feedArgs';
import { feedProvider } from './feedWords';
import { LIST_SUBCOMMANDS } from './listContext';
import { listProvider } from './listWords';
import { buildRegistry } from './registry';
import { SUPPORTED_LOCALES } from '../i18n/supportedLocales';
import { compareWords } from '../lib/words';
import { initialAppState } from '../state/appState';
import { describedRow } from '../test/describedRow';

/** The provider over the real commands of this file. */
const PROVIDER: Provider = (() => {
  const built = buildRegistry([feed, lang, list]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, { capabilities: null, state: initialAppState() });
})();

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string): readonly string[] {
  return startCompletion(text, text.length, [PROVIDER])?.state.candidates ?? [];
}

describe('/feed choices', () => {
  it('offers the subcommands first, and nothing after one', () => {
    expect(candidates('/feed ')).toStrictEqual(FEED_SUBCOMMANDS.toSorted(compareWords));
    expect(candidates('/feed r')).toStrictEqual(['rename', 'rm']);
    expect(candidates('/feed add ')).toStrictEqual([]);
  });

  it('describes each as the feed provider does', () => {
    const provider = feedProvider(initialAppState());

    for (const word of FEED_SUBCOMMANDS) {
      expect(describedRow(PROVIDER, word, '/feed ').description).toBe(
        describedRow(provider, word, '/feed ').description,
      );
    }

    expect(describedRow(PROVIDER, 'rm', '/feed ').description).toBe('Remove sources from a feed');
  });
});

describe('/list choices', () => {
  it('offers the subcommands first, and nothing after one', () => {
    expect(candidates('/list ')).toStrictEqual(LIST_SUBCOMMANDS.toSorted(compareWords));
    expect(candidates('/list re')).toStrictEqual(['remove', 'rename']);
    expect(candidates('/list open ')).toStrictEqual([]);
  });

  it('describes each as the list provider does', () => {
    const provider = listProvider(initialAppState());

    for (const word of LIST_SUBCOMMANDS) {
      expect(describedRow(PROVIDER, word, '/list ').description).toBe(
        describedRow(provider, word, '/list ').description,
      );
    }

    expect(describedRow(PROVIDER, 'add', '/list ').description).toBe('Add an account to a list');
  });
});

describe('/lang choices', () => {
  it('offers every language code and auto first, and nothing after one', () => {
    expect(candidates('/lang ')).toStrictEqual(
      [...SUPPORTED_LOCALES.map((one) => one.code), 'auto'].toSorted(compareWords),
    );
    expect(candidates('/language au')).toStrictEqual(['auto']);
    expect(candidates('/lang auto ')).toStrictEqual([]);
  });

  it('describes auto and the languages', () => {
    expect(describedRow(PROVIDER, 'auto', '/lang ').description).toBe(
      'Follow the instance default, then the browser',
    );
    expect(describedRow(PROVIDER, 'de', '/lang ').description).toBe('German (de)');
  });
});
