/**
 * Tests for the post's language (WFE-467): the default chain, the reply rule,
 * the session's pick and the reducer that keeps them.
 */
import { describe, expect, it } from 'vitest';

import { initialAppState } from './appState';
import {
  defaultPostLanguage,
  postLanguageFor,
  postLanguageReducer,
  withPostLanguage,
} from './postLanguage';
import { appReducer } from './reducer';
import { installFakeLocale } from '../test/i18n';

const KEY = 'https://wired.example#1';

describe(defaultPostLanguage, () => {
  it("takes the account's source.language first", () => {
    expect(defaultPostLanguage({ preferred: 'de', ui: 'ja' })).toBe('de');
  });

  it('falls back to the UI language as two letters', () => {
    expect(defaultPostLanguage({ ui: 'zh-Hans' })).toBe('zh');
  });

  it('is none when nothing gives a code', () => {
    expect(defaultPostLanguage({ ui: 'tlh' })).toBe('');
  });

  it("puts the session's pick, none included, over the preference", () => {
    expect(defaultPostLanguage({ picked: 'ru', preferred: 'de', ui: 'en' })).toBe('ru');
    expect(defaultPostLanguage({ picked: '', preferred: 'de', ui: 'en' })).toBe('');
  });

  it('gives a reply the language of the post it answers, when that has one', () => {
    expect(defaultPostLanguage({ replyTo: 'ja', picked: 'ru', ui: 'en' })).toBe('ja');
    expect(defaultPostLanguage({ replyTo: null, picked: 'ru', ui: 'en' })).toBe('ru');
  });
});

describe(postLanguageFor, () => {
  it('reads the UI language in use', () => {
    installFakeLocale({}, 'zh-Hans');

    expect(postLanguageFor(initialAppState(), null)).toBe('zh');
  });

  it('reads what the state knows of the account', () => {
    const state = appReducer(initialAppState(), {
      type: 'postLanguagePreferred',
      accountKey: KEY,
      language: 'de',
    });

    expect(postLanguageFor(state, KEY)).toBe('de');
    expect(postLanguageFor(state, 'other')).toBe('en');
    expect(postLanguageFor(state, KEY, 'fr')).toBe('fr');
  });
});

describe(withPostLanguage, () => {
  it('fills an undecided draft and leaves a decided one', () => {
    const state = initialAppState();

    expect(withPostLanguage(state, KEY, { text: 'a' })).toStrictEqual({
      text: 'a',
      language: 'en',
    });

    const none = { text: 'a', language: '' };

    expect(withPostLanguage(state, KEY, none)).toBe(none);
  });
});

describe(postLanguageReducer, () => {
  it('keeps a pick, and the same state when it repeats', () => {
    const action = { type: 'postLanguagePicked', accountKey: KEY, language: 'ja' } as const;
    const next = postLanguageReducer(initialAppState(), action);

    expect(next.postLanguage.picked.get(KEY)).toBe('ja');
    expect(postLanguageReducer(next, action)).toBe(next);
  });

  it('drops a preference that is no two-letter code', () => {
    const state = initialAppState();
    const action = { type: 'postLanguagePreferred', accountKey: KEY, language: 'ast' } as const;

    expect(postLanguageReducer(state, action)).toBe(state);
  });
});
