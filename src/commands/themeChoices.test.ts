/**
 * Tests for the argument choices of `/theme` (WFE-487): the themes of the
 * settings, each described by the text `/set theme` shows, and nothing after
 * the theme.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import { type Provider, startCompletion } from './complete';
import { command as theme } from './defs/theme';
import { buildRegistry } from './registry';
import { compareWords } from '../lib/words';
import { initialAppState } from '../state/appState';
import { THEMES } from '../state/settings';
import { THEME_DOCS } from '../state/settingValueDocs';
import { describedRow } from '../test/describedRow';

/** The provider over the real `/theme`. */
const PROVIDER: Provider = (() => {
  const built = buildRegistry([theme]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, { capabilities: null, state: initialAppState() });
})();

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string): readonly string[] {
  return startCompletion(text, text.length, [PROVIDER])?.state.candidates ?? [];
}

describe('/theme choices', () => {
  it('offers every theme first, and nothing after one', () => {
    expect(candidates('/theme ')).toStrictEqual(THEMES.toSorted(compareWords));
    expect(candidates('/theme L')).toStrictEqual(['lain']);
    expect(candidates('/theme lain ')).toStrictEqual([]);
  });

  it('describes each theme as /set theme does', () => {
    for (const name of THEMES) {
      expect(describedRow(PROVIDER, name, '/theme ').description).toBe(
        THEME_DOCS[name].description,
      );
    }
  });
});
