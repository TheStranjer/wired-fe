/**
 * Tests for how languages are written in pickers: the entry of a code, the
 * `code — native name — English name` line, and a name in a given language.
 */
import { describe, expect, it } from 'vitest';

import { languageFor, languageLine, languageName } from './languageLabels';

describe(languageFor, () => {
  it('finds the entry of every code, the first and the others', () => {
    expect(languageFor('en').native).toBe('English');
    expect(languageFor('de')).toStrictEqual({ code: 'de', native: 'Deutsch', english: 'German' });
    expect(languageFor('zh-Hans').native).toBe('简体中文');
  });
});

describe(languageLine, () => {
  it('writes the code, the native name and the English name', () => {
    expect(languageLine(languageFor('ja'))).toBe('ja — 日本語 — Japanese');
  });
});

describe(languageName, () => {
  it('names a language in the language asked for, or answers the code', () => {
    expect(languageName('en', 'de')).toBe('German');
    expect(languageName('de', 'en')).toBe('Englisch');
    expect(languageName('en', 'qq')).toBe('qq');
  });
});
