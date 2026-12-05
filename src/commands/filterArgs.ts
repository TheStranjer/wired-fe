/**
 * The grammar of `/filters add <phrase> [--context home,public] [--whole]
 * [--expires 1d]` (WFE-457). Words that are no flag make up the phrase; `"`
 * quotes keep its spacing. Pure.
 */

import { tokenize } from './tokenize';
import type { FilterInput } from '../api/endpoints/filters';
import { t } from '../i18n/translate';
import { type Result, err, ok } from '../lib/result';
import { DEFAULT_CONTEXTS, EXPIRY_PRESETS, FILTER_CONTEXTS } from '../state/filterChoices';

/** What one token, with its value when it is a flag that takes one, adds. */
type Piece = Partial<FilterInput> & { readonly word?: string };

/** The refusal of arguments that do not fit the grammar. */
export function filtersUsage(): string {
  const usage = t('commands.defs.filters.usage');
  return t('commands.defs.filters.usage_error', { usage });
}

/** The contexts of a `--context` value, in the order they are listed. */
function contextsOf(value: string): Result<Piece, string> {
  const words = value
    .toLowerCase()
    .split(',')
    .filter((word) => word !== '');
  const context = FILTER_CONTEXTS.filter((one) => words.includes(one));
  const known: readonly string[] = FILTER_CONTEXTS;
  return context.length > 0 && words.every((word) => known.includes(word))
    ? ok({ context })
    : err(t('commands.defs.filters.context_takes', { words: FILTER_CONTEXTS.join(',') }));
}

/** The seconds of an `--expires` value. */
function expiryOf(value: string): Result<Piece, string> {
  const seconds = EXPIRY_PRESETS.get(value.toLowerCase());
  const words = [...EXPIRY_PRESETS.keys()].join(', ');
  return seconds === undefined
    ? err(t('commands.defs.filters.expires_takes', { words }))
    : ok({ expires_in: seconds });
}

/** The flags that take the token after them. */
const VALUE_FLAGS: ReadonlyMap<string, (value: string) => Result<Piece, string>> = new Map([
  ['--context', contextsOf],
  ['--expires', expiryOf],
]);

/** What {@link token} means; a flag's value is taken off {@link queue}. */
function pieceOf(token: string, queue: string[]): Result<Piece, string> {
  const flag = token.toLowerCase();
  if (flag === '--whole') {
    return ok({ whole_word: true });
  }
  const read = VALUE_FLAGS.get(flag);
  if (read !== undefined) {
    return read(queue.shift() ?? '');
  }
  return flag.startsWith('--') ? err(filtersUsage()) : ok({ word: token });
}

/** The filter the text after `add` describes. */
export function parseFilterAdd(args: string): Result<FilterInput, string> {
  const tokens = tokenize(args);
  const queue = tokens.ok ? [...tokens.value] : [];
  const words: string[] = [];
  let options: Piece = {};
  for (let token = queue.shift(); token !== undefined; token = queue.shift()) {
    const piece = pieceOf(token, queue);
    if (!piece.ok) {
      return piece;
    }
    const { word, ...rest } = piece.value;
    words.push(...(word === undefined ? [] : [word]));
    options = { ...options, ...rest };
  }
  const phrase = words.join(' ').trim();
  return phrase === ''
    ? err(filtersUsage())
    : ok({ context: DEFAULT_CONTEXTS, ...options, phrase });
}
