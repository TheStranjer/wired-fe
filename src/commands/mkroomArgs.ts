/**
 * The arguments of `/mkroom` (WFE-413): the name of the room, then flags.
 * `--public` and `--encrypted` take nothing; `--alias`, `--version` take one
 * word; `--topic` takes the words up to the next flag; `--invite` takes one or
 * more Matrix user ids and adds up when repeated. A word with spaces is
 * quoted, as everywhere on the command line (./tokenize).
 */

import { tokenize } from './tokenize';
import { t } from '../i18n/translate';
import { parseMatrixUserId } from '../lib/matrixUserId';
import { type Result, err, ok } from '../lib/result';

/** What `/mkroom` was asked to make. */
export type RoomSpec = {
  readonly name: string;
  readonly isPublic: boolean;
  readonly encrypted: boolean;
  readonly alias: string | null;
  readonly topic: string | null;
  readonly version: string | null;
  readonly invite: readonly string[];
};

/** What one flag changes in a {@link RoomSpec}. */
type Change = Partial<RoomSpec>;

/** Reads one flag's words into the change it makes, or the line that refuses them. */
type FlagReader = (values: readonly string[], usage: string) => Result<Change, string>;

/** A localpart that cannot be an alias: it holds a `#`, a `:` or a space. */
const BAD_ALIAS = /[#:\s]/u;

/** The refusal to a flag that got the wrong words. */
function usageError(usage: string): Result<never, string> {
  return err(t('commands.usage', { usage }));
}

/** A flag that takes no words: {@link change} when it has none. */
function bare(change: Change): FlagReader {
  return (values, usage) => (values.length === 0 ? ok(change) : usageError(usage));
}

/** `--alias <localpart>`. */
const readAlias: FlagReader = (values, usage) => {
  const [alias] = values;
  if (alias === undefined || values.length !== 1) {
    return usageError(usage);
  }
  return BAD_ALIAS.test(alias)
    ? err(t('commands.defs.mkroom.bad_alias', { alias }))
    : ok({ alias });
};

/** `--version <v>`. */
const readVersion: FlagReader = (values, usage) => {
  const [version] = values;
  return version === undefined || values.length !== 1 ? usageError(usage) : ok({ version });
};

/** `--topic <text>`: every word up to the next flag. */
const readTopic: FlagReader = (values, usage) =>
  values.length === 0 ? usageError(usage) : ok({ topic: values.join(' ') });

/** `--invite @a:b …`. */
const readInvite: FlagReader = (values, usage) => {
  if (values.length === 0) {
    return usageError(usage);
  }
  const bad = values.find((word) => parseMatrixUserId(word) === null);
  return bad === undefined
    ? ok({ invite: values })
    : err(t('commands.room.bad_user', { word: bad }));
};

/** The flags, by the word that spells them. */
const FLAGS: ReadonlyMap<string, FlagReader> = new Map<string, FlagReader>([
  ['--public', bare({ isPublic: true })],
  ['--encrypted', bare({ encrypted: true })],
  ['--alias', readAlias],
  ['--topic', readTopic],
  ['--version', readVersion],
  ['--invite', readInvite],
]);

/** A flag and the words after it. */
type Group = { readonly flag: string; readonly values: readonly string[] };

/** {@link tokens} as the name words before the first flag, then a group for each flag. */
function group(tokens: readonly string[]): { head: readonly string[]; groups: readonly Group[] } {
  const first = tokens.findIndex((token) => token.startsWith('--'));
  const split = first === -1 ? tokens.length : first;
  const groups: Group[] = [];
  for (const token of tokens.slice(split)) {
    const last = groups.at(-1);
    if (token.startsWith('--') || last === undefined) {
      groups.push({ flag: token.toLowerCase(), values: [] });
    } else {
      groups[groups.length - 1] = { flag: last.flag, values: [...last.values, token] };
    }
  }
  return { head: tokens.slice(0, split), groups };
}

/**
 * {@link spec} with {@link flag}'s words applied, or the line that refuses
 * them. A repeated flag replaces what it said before, except `--invite`, which
 * adds the users not yet listed.
 */
function apply(spec: RoomSpec, flag: Group, usage: string): Result<RoomSpec, string> {
  const reader = FLAGS.get(flag.flag);
  if (reader === undefined) {
    return err(t('commands.defs.mkroom.unknown_flag', { flag: flag.flag }));
  }
  const change = reader(flag.values, usage);
  if (!change.ok) {
    return change;
  }
  const invite = [...new Set([...spec.invite, ...(change.value.invite ?? [])])];
  return ok({ ...spec, ...change.value, invite });
}

/** {@link args} as the room to make; refused with {@link usage} when the name is missing or a flag is misused. */
export function parseMkroomArgs(args: string, usage: string): Result<RoomSpec, string> {
  const tokens = tokenize(args);
  if (!tokens.ok) {
    return usageError(usage);
  }
  const { head, groups } = group(tokens.value);
  if (head.length === 0) {
    return usageError(usage);
  }
  let spec: RoomSpec = {
    name: head.join(' '),
    isPublic: false,
    encrypted: false,
    alias: null,
    topic: null,
    version: null,
    invite: [],
  };
  for (const flag of groups) {
    const next = apply(spec, flag, usage);
    if (!next.ok) {
      return next;
    }
    spec = next.value;
  }
  return ok(spec);
}
