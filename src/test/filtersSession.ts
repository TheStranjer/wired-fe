/**
 * What the `/filters` command tests share (WFE-457): lain and bob on one
 * instance and a context over the real reducer with `/as` and `/filters`
 * registered.
 */
import { type Mock, vi } from 'vitest';

import { accountOn, signedInOn } from './backendSessions';
import { fakeCommandContext } from './commandContext';
import { FILTER_ACCOUNT, filterDesk, filterV1 } from './filterDesk';
import { command as as } from '../commands/defs/as';
import { command as filters } from '../commands/defs/filters';
import { buildRegistry } from '../commands/registry';
import type { CommandContext, CommandOutcome, Registry } from '../commands/types';
import type { AppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';

const BOB = { ...accountOn(FILTER_ACCOUNT.origin, 'bob@wired.example'), token: 'bob-token' };

/** Two filters that differ in case and context alone. */
export const CAT_FILTERS = [
  filterV1('cats', { id: '1' }),
  filterV1('Cats', { id: '2', context: ['public'] }),
];

/** The registry of the two commands. */
export function filtersRegistry(): Registry {
  const built = buildRegistry([as, filters]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return built.value;
}

/** lain active and bob signed in, on an instance detected as {@link capabilities}. */
export function filtersState(capabilities: Parameters<typeof signedInOn>[1]): AppState {
  const both: AppAction = {
    type: 'accounts',
    accounts: [FILTER_ACCOUNT, BOB],
    activeKey: FILTER_ACCOUNT.key,
  };
  return [...signedInOn(FILTER_ACCOUNT, capabilities), both].reduce(appReducer, filterDesk());
}

/** What a {@link filtersSession} offers its test. */
type FiltersSession = {
  readonly state: () => AppState;
  readonly dispatch: (action: AppAction) => void;
  readonly print: Mock<CommandContext['print']>;
  /** Every line printed so far. */
  readonly printed: () => readonly string[];
  /** Run `/filters` with {@link args}. */
  readonly run: (args: string) => Promise<CommandOutcome>;
  /** Run `/as` with {@link args}. */
  readonly as: (args: string) => Promise<CommandOutcome>;
};

/** A running session whose state the commands move. */
export function filtersSession(initial: AppState): FiltersSession {
  let state = initial;
  const dispatch = (action: AppAction): void => {
    state = appReducer(state, action);
  };
  const print = vi.fn<CommandContext['print']>();
  const context = (): CommandContext => {
    const base = fakeCommandContext({
      registry: filtersRegistry(),
      state,
      windows: state.windows,
      dispatch,
      dispatchWindows: (action) => {
        dispatch({ type: 'windows', action });
      },
      print,
    });
    base.stores.accounts.add(FILTER_ACCOUNT);
    base.stores.accounts.add(BOB);
    return base;
  };
  return {
    state: () => state,
    dispatch,
    print,
    printed: () => print.mock.calls.map(([text]) => text),
    run: async (args: string): Promise<CommandOutcome> => await filters.run(args, context()),
    as: async (args: string): Promise<CommandOutcome> => await as.run(args, context()),
  };
}

/** The failure message of {@link outcome}; empty for a success. */
export function failureOf(outcome: CommandOutcome): string {
  return outcome.ok ? '' : outcome.message;
}
