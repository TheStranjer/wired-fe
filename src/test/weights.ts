/**
 * What the Connected weights tests share: the weights a server answers, the
 * endpoint with a record of what it was asked, and, for `/weights`, lain and
 * bob on one instance over the real reducer with `/as` and `/weights`
 * registered.
 */
import { http, HttpResponse } from 'msw';
import { vi } from 'vitest';

import { accountOn, signedInOn } from './backendSessions';
import { fakeCommandContext } from './commandContext';
import { server } from './server';
import { command as as } from '../commands/defs/as';
import { command as weights } from '../commands/defs/weights';
import { buildRegistry } from '../commands/registry';
import type { CommandContext, CommandOutcome, Registry } from '../commands/types';
import { type AppState, initialAppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';

/** The active account. */
const LAIN = accountOn('https://wired.example', 'lain');

/** The other signed-in account. */
const BOB = { ...accountOn(LAIN.origin, 'bob'), token: 'bob-token' };

/** Where the weights live. */
const WEIGHTS_URL = `${LAIN.origin}/api/v1/wired/timelines/connected/weights`;

/** The seven weights every server with Connected sends. */
export const BASE_WEIGHTS = {
  affinity: 1,
  social_proof: 1.5,
  velocity: 2,
  tag_affinity: 0,
  replies: 3,
  exploration: 0.2,
  out_of_network: 0.7,
};

/** The answer of a server that also has text and image similarity. */
export const ALL_WEIGHTS = { ...BASE_WEIGHTS, content: 1, visual: 0.5 };

/** One request the weights endpoint saw. */
type Call = { readonly method: string; readonly body: unknown; readonly auth: string | null };

/** What the instance was detected to do. */
type Detected = Parameters<typeof signedInOn>[1];

/** Answer every weights request with {@link body}; returns the requests seen. */
export function serveWeights(body: object, status = 200): Call[] {
  const calls: Call[] = [];
  server.use(
    http.all(WEIGHTS_URL, async ({ request }) => {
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
export function weightsRegistry(): Registry {
  const built = buildRegistry([as, weights]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return built.value;
}

/** lain active and bob signed in, on an instance detected as {@link capabilities}. */
function weightsState(capabilities: Detected): AppState {
  const both: AppAction = { type: 'accounts', accounts: [LAIN, BOB], activeKey: LAIN.key };
  const actions = [...signedInOn(LAIN, capabilities), both];
  return actions.reduce(appReducer, initialAppState());
}

/** What a {@link weightsSession} offers its test. */
type WeightsSession = {
  /** Every line printed so far. */
  readonly printed: () => readonly string[];
  /** Run `/weights` with {@link args}; the failure message, empty for a success. */
  readonly run: (args: string) => Promise<string>;
  /** Run `/as` with {@link args}; the failure message, empty for a success. */
  readonly as: (args: string) => Promise<string>;
};

/** The failure message of {@link outcome}; empty for a success. */
function failureOf(outcome: CommandOutcome): string {
  return outcome.ok ? '' : outcome.message;
}

/** A session on an instance detected as {@link capabilities}, or over {@link state}. */
export function weightsSession(
  capabilities: Detected,
  state: AppState = weightsState(capabilities),
): WeightsSession {
  const print = vi.fn<CommandContext['print']>();
  const context = (): CommandContext => {
    const base = fakeCommandContext({
      registry: weightsRegistry(),
      state,
      windows: state.windows,
      print,
    });
    base.stores.accounts.add(LAIN);
    base.stores.accounts.add(BOB);
    return base;
  };
  return {
    printed: () => print.mock.calls.map(([text]) => text),
    run: async (args) => failureOf(await weights.run(args, context())),
    as: async (args) => failureOf(await as.run(args, context())),
  };
}
