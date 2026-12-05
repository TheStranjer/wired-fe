/**
 * The flags `/post` and `/compose` share: `--at <time>` (./atFlag) and
 * `--lang <code>` (./postLanguageFlag), each at the start or the end of the
 * arguments and in either order.
 */

import { type Timed, splitAt } from './atFlag';
import { splitLanguage } from './postLanguageFlag';
import type { CommandContext } from './types';
import { type Result, ok } from '../lib/result';

/** The arguments without the flags, trimmed, and what the flags named. */
export type PostFlags = Timed & { readonly language: string | undefined };

/** {@link args} with both flags read; the refusal of one that cannot be. */
export function splitPostFlags(args: string, context: CommandContext): Result<PostFlags, string> {
  const outer = splitLanguage(args);
  if (!outer.ok) {
    return outer;
  }
  const timed = splitAt(outer.value.rest, context);
  if (!timed.ok) {
    return timed;
  }
  const { language } = outer.value;
  if (language !== undefined) {
    return ok({ ...timed.value, language });
  }
  // A `--lang` inside of `--at` only reaches an end once `--at` is cut off.
  const inner = splitLanguage(timed.value.rest);
  return inner.ok
    ? ok({ rest: inner.value.rest.trim(), at: timed.value.at, language: inner.value.language })
    : inner;
}
