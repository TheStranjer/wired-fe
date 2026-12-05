/**
 * The commands `/as` runs as another account instead of posting their text
 * (decision 6): the follow request commands. Any other text `/as` is given,
 * slash or not, is posted as before.
 */

import { followRequestRun } from './followRequestRun';
import { parseInput } from './parseInput';
import { requestsRun } from './requestsRun';
import type { CommandContext, CommandOutcome } from './types';

/** A command run as the account under `asKey`. */
type AsRun = (args: string, context: CommandContext, asKey: string) => Promise<CommandOutcome>;

/** The commands `/as` can run, by name. */
const AS_RUNS: ReadonlyMap<string, AsRun> = new Map<string, AsRun>([
  ['accept', followRequestRun('authorize')],
  ['reject', followRequestRun('reject')],
  ['requests', requestsRun],
]);

/** {@link text} run as {@link asKey} when it is one of those commands; null otherwise. */
export function asCommand(
  text: string,
  context: CommandContext,
  asKey: string,
): Promise<CommandOutcome> | null {
  const parsed = parseInput(text);
  if (parsed.kind !== 'command') {
    return null;
  }
  return AS_RUNS.get(parsed.name)?.(parsed.rest, context, asKey) ?? null;
}
