/**
 * What the `/recipients` command tests share (WFE-478): nine's post naming
 * alice, bob and the replier, and a command context over a session whose
 * focused window is a reply composer bound to a post, plus the readers of what
 * a run dispatched and printed. The capabilities of the instance come from the
 * caller, since this layer may not reach src/capabilities.
 */
import { vi } from 'vitest';

import { accountOn, signedInOn } from './backendSessions';
import { fakeCommandContext } from './commandContext';
import { status } from './fixtures';
import type { Status } from '../api/schemas/status';
import type { CommandContext } from '../commands/types';
import { type AppState, initialAppState } from '../state/appState';
import { composerFields } from '../state/composerActions';
import { composerWindowFor } from '../state/composerWindow';
import { type AppAction, appReducer } from '../state/reducer';
import { replierFor } from '../state/replier';
import { replyFields } from '../state/replyDraft';

/** The instance of the replier. */
const ORIGIN = 'https://wired.example';

/** The replier. */
export const REPLIER = accountOn(ORIGIN, 'lain@wired.example');

/** Nine's post, naming alice, bob and the replier. */
export const RECIPIENT_POST: Status = status('7', {
  account: { ...status('x').account, acct: 'nine@pleroma.example' },
  mentions: ['alice', 'bob', 'lain'].map((name) => ({
    id: name,
    username: name,
    acct: `${name}@wired.example`,
    url: `${ORIGIN}/@${name}`,
  })),
});

/** The recipients of {@link RECIPIENT_POST} for the replier. */
export const RECIPIENT_ACCTS = ['nine@pleroma.example', 'alice@wired.example', 'bob@wired.example'];

/** A session on an instance detected as {@link capabilities}, with a reply composer to {@link post} focused. */
export function replyComposerContext(
  capabilities: Parameters<typeof signedInOn>[1],
  post: Status,
): CommandContext {
  const base = signedInOn(REPLIER, capabilities).reduce<AppState>(appReducer, initialAppState());
  const opened = appReducer(base, {
    type: 'windows',
    action: composerWindowFor(REPLIER.key, base.windows.windows),
  });
  const fields = replyFields(post, {
    ...replierFor(opened, REPLIER.key),
    accountKey: REPLIER.key,
    defaultVisibility: 'public',
  });
  const state = appReducer(opened, {
    type: 'composerEdit',
    windowId: opened.windows.activeId,
    patch: fields,
  });
  return fakeCommandContext({ state, windows: state.windows });
}

/** The actions the command dispatched. */
export function dispatched(context: CommandContext): AppAction[] {
  return vi.mocked(context.dispatch).mock.calls.map(([action]) => action);
}

/** The lines the command printed. */
export function printed(context: CommandContext): string[] {
  return vi.mocked(context.print).mock.calls.map(([text]) => text);
}

/** A context over the session of {@link context} once the actions it dispatched have run. */
export function afterDispatch(context: CommandContext): CommandContext {
  const state = dispatched(context).reduce(appReducer, context.state);
  return fakeCommandContext({ state, windows: state.windows });
}

/** The addressed accts of the focused composer once the dispatched actions have run. */
export function addressedAfter(context: CommandContext): readonly string[] | undefined {
  const { state } = afterDispatch(context);
  return composerFields(state, state.windows.activeId).recipients?.addressed;
}

/** {@link context} with the focused composer's draft as {@link edit} makes it. */
export function withDraft(
  context: CommandContext,
  edit: (fields: ReturnType<typeof composerFields>) => ReturnType<typeof composerFields>,
): CommandContext {
  const id = context.state.windows.activeId;
  const composers = new Map([[id, edit(composerFields(context.state, id))]]);
  const state = { ...context.state, composers };
  return fakeCommandContext({ state, windows: state.windows });
}

/** The people a post names, besides the replier. */
const NAMED = ['a', 'b', 'c', 'd'].map((name) => ({
  id: name,
  username: name,
  acct: `${name}@wired.example`,
  url: `${ORIGIN}/@${name}`,
}));

/** The replier's own mention, which never becomes a recipient. */
const SELF = {
  id: '1',
  username: 'lain',
  acct: REPLIER.handle,
  url: `${ORIGIN}/@lain`,
};

/** A post by nine naming {@link count} people (`a` to `d`) besides nine and the replier. */
export function postNaming(count: number): Status {
  return status('7', {
    account: { ...status('x').account, acct: 'nine@pleroma.example' },
    mentions: [...NAMED.slice(0, count), SELF],
  });
}
