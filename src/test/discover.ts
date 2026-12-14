/**
 * What the `/discover` command tests share: lain and bob on one instance, the
 * preferences endpoint with a record of what it was asked, and a context over
 * the real reducer with `/as` and `/discover` registered.
 */
import { http, HttpResponse } from 'msw';
import { vi } from 'vitest';

import { accountOn, signedInOn } from './backendSessions';
import { fakeCommandContext } from './commandContext';
import { server } from './server';
import { command as as } from '../commands/defs/as';
import { command as discover } from '../commands/defs/discover';
import { buildRegistry } from '../commands/registry';
import type { CommandContext, CommandOutcome, Registry } from '../commands/types';
import { type AppState, initialAppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';

/** The active account. */
const LAIN = accountOn('https://wired.example', 'lain');

/** The other signed-in account. */
const BOB = { ...accountOn(LAIN.origin, 'bob'), token: 'bob-token' };

/** Where the preferences live. */
const PREFERENCES_URL = `${LAIN.origin}/api/v1/wired/timelines/connected/preferences`;

/** One request the preferences endpoint saw. */
type Call = { readonly method: string; readonly body: unknown; readonly auth: string | null };

/** What the instance was detected to do. */
type Detected = Parameters<typeof signedInOn>[1];

/** The server's answer for {@link consent} and a filter. */
export function preferences(
  consent: string | null,
  enabled = true,
  languages: readonly string[] = ['en', 'de'],
): { consent: string | null; language_filter: { enabled: boolean; languages: readonly string[] } } {
  return { consent, language_filter: { enabled, languages } };
}

/** Answer every preferences request with {@link body}; returns the requests seen. */
export function servePreferences(body: object, status = 200): Call[] {
  const calls: Call[] = [];
  server.use(
    http.all(PREFERENCES_URL, async ({ request }) => {
      const text = await request.text();
      const sent: unknown = text === '' ? null : JSON.parse(text);
      const auth = request.headers.get('authorization');
      calls.push({ method: request.method, body: sent, auth });
      return HttpResponse.json(body, { status });
    }),
  );
  return calls;
}

/** The registry of the two commands. */
export function discoverRegistry(): Registry {
  const built = buildRegistry([as, discover]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return built.value;
}

/** lain active and bob signed in, on an instance detected as {@link capabilities}. */
function discoverState(capabilities: Detected): AppState {
  const both: AppAction = { type: 'accounts', accounts: [LAIN, BOB], activeKey: LAIN.key };
  const actions = [...signedInOn(LAIN, capabilities), both];
  return actions.reduce(appReducer, initialAppState());
}

/** What a {@link discoverSession} offers its test. */
type DiscoverSession = {
  /** Every line printed so far. */
  readonly printed: () => readonly string[];
  /** Every action dispatched so far. */
  readonly dispatched: () => readonly AppAction[];
  /** Run `/discover` with {@link args}; the failure message, empty for a success. */
  readonly run: (args: string) => Promise<string>;
  /** Run `/as` with {@link args}; the failure message, empty for a success. */
  readonly as: (args: string) => Promise<string>;
};

/** The failure message of {@link outcome}; empty for a success. */
function failureOf(outcome: CommandOutcome): string {
  return outcome.ok ? '' : outcome.message;
}

/** A session on an instance detected as {@link capabilities}, or over {@link state}. */
export function discoverSession(
  capabilities: Detected,
  state: AppState = discoverState(capabilities),
): DiscoverSession {
  const print = vi.fn<CommandContext['print']>();
  const dispatch = vi.fn<CommandContext['dispatch']>();
  const context = (): CommandContext => {
    const base = fakeCommandContext({
      registry: discoverRegistry(),
      state,
      windows: state.windows,
      print,
      dispatch,
    });
    base.stores.accounts.add(LAIN);
    base.stores.accounts.add(BOB);
    return base;
  };
  return {
    printed: () => print.mock.calls.map(([text]) => text),
    dispatched: () => dispatch.mock.calls.map(([action]) => action),
    run: async (args) => failureOf(await discover.run(args, context())),
    as: async (args) => failureOf(await as.run(args, context())),
  };
}
