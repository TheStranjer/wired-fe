/**
 * The command context the list command tests share (AGENTS.md "Testing"):
 * lain (active) and bob signed in, with `/as`, `/list` and `/lists` loaded.
 */
import { BOB, LAIN, signedIn } from './accountWindows';
import { command as as } from '../commands/defs/as';
import { command as list } from '../commands/defs/list';
import { command as lists } from '../commands/defs/lists';
import { buildRegistry } from '../commands/registry';
import type { CommandContext } from '../commands/types';

/** The registry of the three list commands. */
const BUILT = buildRegistry([as, list, lists]);

/** lain (active) and bob signed in, with the commands loaded. */
export function listContext(): CommandContext {
  const context = signedIn([LAIN, BOB]);
  return BUILT.ok ? { ...context, registry: BUILT.value } : context;
}
