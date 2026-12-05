/**
 * What a keyword filter can be made of (WFE-457): the contexts and the expiry
 * presets that the filter form and `/filters add` share, and the words the
 * contexts are told in.
 */

import type { FilterContext } from '../api/schemas/filter';
import type { MessageKey } from '../i18n/messages';
import { t } from '../i18n/translate';

/** Every context, in the order they are listed. */
export const FILTER_CONTEXTS: readonly FilterContext[] = [
  'home',
  'notifications',
  'public',
  'thread',
  'account',
];

/** The contexts a new filter starts with. */
export const DEFAULT_CONTEXTS: readonly FilterContext[] = [
  'home',
  'notifications',
  'public',
  'thread',
];

/** Mastodon's expiry presets, as `--expires` spells them, in seconds. */
export const EXPIRY_PRESETS: ReadonlyMap<string, number> = new Map([
  ['30m', 1800],
  ['1h', 3600],
  ['6h', 21_600],
  ['12h', 43_200],
  ['1d', 86_400],
  ['7d', 604_800],
]);

/** The short word of each context. */
const CONTEXT_WORDS: Readonly<Record<FilterContext, MessageKey>> = {
  home: 'state.filter_contexts.home',
  notifications: 'state.filter_contexts.notifications',
  public: 'state.filter_contexts.public',
  thread: 'state.filter_contexts.thread',
  account: 'state.filter_contexts.account',
};

/** The short word of {@link context}. */
export function contextWord(context: FilterContext): string {
  return t(CONTEXT_WORDS[context]);
}

/** The short words of {@link contexts}, comma-separated. */
export function contextWords(contexts: readonly FilterContext[]): string {
  return contexts.map(contextWord).join(', ');
}
