/**
 * The language a post is written in (WFE-467), which is not the language of
 * WiredFE's own text (decision 19). A box's own choice wins (the draft names
 * it); otherwise a reply takes the language of the post it answers, and any
 * other post takes what the reader last picked for the account this session,
 * else the account's `source.language`, else the UI language, else none. Codes
 * are ISO 639-1; `''` means "send no language". The picks and the account
 * preferences live in memory only.
 */

import type { Draft } from './draft';
import { activeLocale } from '../i18n/activeLocale';
import { twoLetterCode } from '../lib/languageCode';

/** What is known of each account's posting language, by account key. */
export type PostLanguages = {
  /** The account's `source.language` from `verify_credentials`. */
  readonly preferred: ReadonlyMap<string, string>;
  /** What the reader last picked in a box this session; `''` is "none". */
  readonly picked: ReadonlyMap<string, string>;
};

/** Nothing known yet. */
export const NO_POST_LANGUAGES: PostLanguages = { preferred: new Map(), picked: new Map() };

/** One thing that can happen to what is known. */
export type PostLanguageAction = {
  readonly type: 'postLanguagePreferred' | 'postLanguagePicked';
  readonly accountKey: string;
  readonly language: string;
};

/** What the default is chosen from, strongest first. */
export type LanguageSources = {
  /** The language of the post being answered, if any. */
  readonly replyTo?: string | null | undefined;
  readonly picked?: string | undefined;
  readonly preferred?: string | undefined;
  /** The language of WiredFE's own text. */
  readonly ui: string;
};

/** The code a post starts with; `''` when none is to be sent. */
export function defaultPostLanguage(sources: LanguageSources): string {
  const { replyTo, picked, preferred, ui } = sources;
  return twoLetterCode(replyTo) ?? picked ?? preferred ?? twoLetterCode(ui) ?? '';
}

/** The default of a post by {@link accountKey}, answering a post in {@link replyTo} if given. */
export function postLanguageFor(
  state: { readonly postLanguage: PostLanguages },
  accountKey: string | null,
  replyTo?: string | null,
): string {
  const key = accountKey ?? '';
  const { picked, preferred } = state.postLanguage;
  return defaultPostLanguage({
    replyTo,
    picked: picked.get(key),
    preferred: preferred.get(key),
    ui: activeLocale(),
  });
}

/** {@link draft} with {@link accountKey}'s default language, unless it already settled on one. */
export function withPostLanguage(
  state: { readonly postLanguage: PostLanguages },
  accountKey: string | null,
  draft: Draft,
): Draft {
  return draft.language === undefined
    ? { ...draft, language: postLanguageFor(state, accountKey) }
    : draft;
}

/** {@link map} with {@link key} holding {@link value}; the same map when it already does. */
function put(
  map: ReadonlyMap<string, string>,
  key: string,
  value: string,
): ReadonlyMap<string, string> {
  return map.get(key) === value ? map : new Map(map).set(key, value);
}

/**
 * {@link state} after {@link action}; the same state when nothing changes. A
 * preference that is no two-letter code is not kept.
 */
export function postLanguageReducer<S extends { readonly postLanguage: PostLanguages }>(
  state: S,
  action: PostLanguageAction,
): S {
  const field = action.type === 'postLanguagePicked' ? 'picked' : 'preferred';
  const value = field === 'picked' ? action.language : twoLetterCode(action.language);
  if (value === null) {
    return state;
  }
  const held = state.postLanguage[field];
  const next = put(held, action.accountKey, value);
  return next === held
    ? state
    : { ...state, postLanguage: { ...state.postLanguage, [field]: next } };
}
