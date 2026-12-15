/**
 * The setup the `/default` tests share (WFE-501): lain and bob signed in on
 * one instance, a context whose registry holds the commands given, and the
 * shared `wired` settings served over MSW. Test wiring only; no assertion
 * lives here.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';

import { BOB, LAIN, signedInBoth } from './bookmarkDesk';
import { fakeCommandContext } from './commandContext';
import { server } from './server';
import { buildRegistry } from '../commands/registry';
import type { CommandContext, CommandDefinition } from '../commands/types';
import type { AppState } from '../state/appState';
import { type AppAction, appReducer } from '../state/reducer';

/** What the instance can do, as the app state stores it. */
type Detected =
  AppState['profiles'] extends ReadonlyMap<string, infer P>
    ? P extends { readonly capabilities: infer C }
      ? C
      : never
    : never;

/** Both accounts signed in, their one instance detected as {@link capabilities}, then {@link actions}. */
export function signedInAs(capabilities: Detected, actions: readonly AppAction[] = []): AppState {
  const profile = { origin: LAIN.origin, title: 'wired', capabilities };
  return [{ type: 'profile', profile } as const, ...actions].reduce(appReducer, signedInBoth());
}

/** A context over {@link state} with {@link commands} registered and both accounts stored. */
export function defaultContext(
  state: AppState,
  commands: readonly CommandDefinition[],
): CommandContext {
  const registry = buildRegistry(commands);
  if (!registry.ok) {
    throw new Error(registry.error);
  }
  const context = fakeCommandContext({ state, windows: state.windows, registry: registry.value });
  for (const account of [LAIN, BOB]) {
    context.stores.accounts.add(account);
  }
  return context;
}

/** Serves the shared store with {@link status} and {@link body}; returns the requests seen. */
export function serveShared(status: number, body: JsonBodyType): Request[] {
  const seen: Request[] = [];
  const answer = ({ request }: { request: Request }): Response => {
    seen.push(request.clone());
    return HttpResponse.json(body, { status });
  };
  const url = `${LAIN.origin}/api/v1/pleroma/settings/wired`;
  server.use(http.get(url, answer), http.patch(url, answer));
  return seen;
}
