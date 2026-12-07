/**
 * Tests for the completion of `--flags` on the real commands (WFE-485): the
 * flags of a line are offered by prefix and described, each only once, the
 * values of a flag follow it, and every other word is left to the providers
 * behind.
 */
import { describe, expect, it } from 'vitest';

import type { ChoiceContext } from './choiceTypes';
import { startCompletion } from './complete';
import { loadDefinitions } from './definitions';
import { flagProvider } from './flagProvider';
import { buildRegistry } from './registry';
import { suggestionView } from './suggest';
import type { Registry } from './types';
import { initialAppState } from '../state/appState';
import { PLACEMENT_DOCS } from '../state/settingValueDocs';

/** The registry of every real command. */
function realRegistry(): Registry {
  const loaded = loadDefinitions();
  const built = loaded.ok ? buildRegistry(loaded.value) : loaded;
  if (!built.ok) {
    throw new Error(built.error);
  }
  return built.value;
}

/** What the declarations may read: nobody signed in, no backend known. */
const CONTEXT: ChoiceContext = { capabilities: null, state: initialAppState() };

/** The provider over the real commands. */
const PROVIDER = flagProvider(realRegistry(), CONTEXT);

/** What Tab would cycle through for {@link text} with the caret at its end. */
function candidates(text: string): readonly string[] {
  return startCompletion(text, text.length, [PROVIDER])?.state.candidates ?? [];
}

describe(flagProvider, () => {
  it('offers --in after /home --, and the placements after --in', () => {
    expect(candidates('/home --')).toStrictEqual(['--in']);
    expect(candidates('/home --in ')).toStrictEqual(['float', 'here', 'hidden', 'split', 'vsplit']);
    expect(candidates('/home --in v')).toStrictEqual(['vsplit']);
  });

  it('describes the placements as /set replyIn does', () => {
    const view = suggestionView({ text: '/home --in ', cursor: 11 }, [PROVIDER], null);

    expect(view?.rows.map((row) => [row.label, row.description, row.detail])).toStrictEqual(
      ['float', 'here', 'hidden', 'split', 'vsplit'].map((word) => {
        const doc = PLACEMENT_DOCS[word as keyof typeof PLACEMENT_DOCS];
        return [word, doc.description, doc.detail];
      }),
    );
  });

  it('describes a flag with its message and detail', () => {
    expect(PROVIDER.describe?.('--in', '/home ')).toStrictEqual({
      word: '--in',
      label: '--in',
      description: 'Where the window opens',
      detail:
        'Places the window it opens. Without it the setting for that kind of window decides, then the default placement.',
    });
    expect(PROVIDER.describe?.('--in', '/home --in ')).toBeUndefined();
    expect(PROVIDER.describe?.('--in', '/fav ')).toBeUndefined();
    expect(PROVIDER.describe?.('--in')).toBeUndefined();
  });

  it('offers the flags of /compose by prefix, and the language codes after --lang', () => {
    expect(candidates('/compose hello --la')).toStrictEqual(['--lang']);
    expect(candidates('/compose -')).toStrictEqual(['--at', '--in', '--lang']);
    expect(candidates('/compose --lang ')).toStrictEqual([
      'de',
      'en',
      'es',
      'ja',
      'none',
      'ru',
      'zh',
    ]);
    expect(candidates('/compose --lang d')).toStrictEqual(['de']);
  });

  it('names the languages in the language in use, and none', () => {
    expect(PROVIDER.describe?.('de', '/compose --lang ')).toMatchObject({
      description: 'German',
    });
    expect(PROVIDER.describe?.('none', '/compose --lang ')).toMatchObject({
      description: 'Send no language',
    });
  });

  it('offers both flags of /postas, and the one left once one is typed', () => {
    expect(candidates('/postas --')).toStrictEqual(['--clear', '--global']);
    expect(candidates('/postas --global --')).toStrictEqual(['--clear']);
    expect(candidates('/postas --clear --global --')).toStrictEqual([]);
  });

  it('does not offer a flag already used, wherever it stands', () => {
    expect(candidates('/compose --in float hello --')).toStrictEqual(['--at', '--lang']);
    expect(candidates('/compose --at +2h --lang en --')).toStrictEqual(['--in']);
  });

  it('offers nothing after --at, whose time is free-form', () => {
    expect(candidates('/compose --at ')).toStrictEqual([]);
    expect(PROVIDER.accepts('', false, '/compose --at ')).toBe(true);
  });

  it('offers the values of --replies to /list and the switches of /poll and /lang', () => {
    expect(candidates('/list new news --replies ')).toStrictEqual(['followed', 'list', 'none']);
    expect(candidates('/poll "Tea?" a b --')).toStrictEqual(['--hours', '--multiple']);
    expect(candidates('/lang --p')).toStrictEqual(['--pick']);
    expect(candidates('/poll "Tea?" --hours ')).toStrictEqual([]);
  });

  it('works behind /as and by an alias, any case', () => {
    expect(candidates('/as @me@wired.example /HOME --')).toStrictEqual(['--in']);
    expect(candidates('/n --')).toStrictEqual(['--in']);
  });

  it('leaves other words and commands without flags to the providers behind it', () => {
    expect(PROVIDER.accepts('--in', true, '--in')).toBe(false);
    expect(PROVIDER.accepts('x', false, '/home x')).toBe(false);
    expect(PROVIDER.accepts('', false, '/home ')).toBe(false);
    expect(PROVIDER.accepts('--', false, '/fav --')).toBe(false);
  });

  it('leaves a literal line, an unknown command and a missing line alone', () => {
    expect(PROVIDER.accepts('--', false, '//home --')).toBe(false);
    expect(PROVIDER.accepts('--', false, '/nope --')).toBe(false);
    expect(PROVIDER.accepts('--', false)).toBe(false);
    expect(PROVIDER.candidates('--')).toStrictEqual([]);
  });

  it('is asked about the empty word, so the values open right after the flag', () => {
    expect(PROVIDER.bare).toBe(true);
  });
});
