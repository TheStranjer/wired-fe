/**
 * What the scheduled post tests share (AGENTS.md "Testing"): lain and bob on
 * one instance, a fixed local "now", scheduled posts at local times, and a
 * command context over the real reducer with `/as` and `/scheduled` registered.
 */
import { fakeCommandContext } from './commandContext';
import { accountKey, type StoredAccount } from '../accounts/accountStore';
import type { ScheduledStatus } from '../api/schemas/scheduledStatus';
import { command as as } from '../commands/defs/as';
import { command as scheduled } from '../commands/defs/scheduled';
import { buildRegistry } from '../commands/registry';
import type { CommandContext } from '../commands/types';
import { type AppState, initialAppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';

export const SCHEDULE_ORIGIN = 'https://wired.example';

/** An account of the instance. */
function accountOf(id: string, name: string): StoredAccount {
  return {
    key: accountKey(SCHEDULE_ORIGIN, id),
    origin: SCHEDULE_ORIGIN,
    accountId: id,
    handle: `${name}@wired.example`,
    token: `token-${name}`,
    refreshToken: null,
    expiresAt: null,
  };
}

export const SCHEDULE_LAIN = accountOf('1', 'lain');
export const SCHEDULE_BOB = accountOf('2', 'bob');

/** 5 December 2026, 09:00:00 local. */
export const SCHEDULE_NOW = new Date(2026, 11, 5, 9, 0, 0);

/** A post scheduled for `hour`:00 local on that day. */
export function scheduledAt(id: string, hour: number, text = `post ${id}`): ScheduledStatus {
  return {
    id,
    scheduled_at: new Date(2026, 11, 5, hour, 0).toISOString(),
    params: { text, spoiler_text: '', visibility: 'public' },
    media_attachments: [],
  };
}

/** lain active, bob signed in too. */
export function scheduleState(): AppState {
  return appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [SCHEDULE_LAIN, SCHEDULE_BOB],
    activeKey: SCHEDULE_LAIN.key,
  });
}

/** The context of a command run over {@link state}, moving it through {@link dispatch}. */
export function scheduleContext(
  state: AppState,
  dispatch: (action: AppAction) => void,
  print: (text: string) => void,
): CommandContext {
  const registry = buildRegistry([as, scheduled]);
  if (!registry.ok) {
    throw new Error(registry.error);
  }
  const base = fakeCommandContext();
  for (const account of [SCHEDULE_LAIN, SCHEDULE_BOB]) {
    base.stores.accounts.add(account);
  }
  return {
    ...base,
    registry: registry.value,
    state,
    windows: state.windows,
    dispatch,
    dispatchWindows: (action) => {
      dispatch({ type: 'windows', action });
    },
    print,
    now: () => SCHEDULE_NOW,
  };
}
