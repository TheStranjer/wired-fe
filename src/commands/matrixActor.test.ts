/**
 * Tests for `resolveActor` (WFE-408): the account of the focused window acts
 * through its bound Matrix session. An instance without Matrix, an account
 * without a Matrix identity, and a session that is missing are each one
 * refusal that sends nothing; a bound account's calls go through the
 * session's `request`.
 */
import * as v from 'valibot';
import { describe, expect, it, vi } from 'vitest';

import { resolveActor } from './matrixActor';
import type { CommandContext } from './types';
import type { AccountMatrix } from '../accounts/accountStore';
import { ok } from '../lib/result';
import { initialAppState } from '../state/appState';
import { appReducer } from '../state/reducer';
import { fakeCommandContext } from '../test/commandContext';
import { homeserver } from '../test/roomCommand';
import { ACCOUNT, roomDesk } from '../test/roomWindow';

const WHOAMI = { method: 'GET', path: '/v3/account/whoami', schema: v.object({}) } as const;

/** The refusal message of {@link context}'s actor. */
function refusal(context: CommandContext): string | null {
  const actor = resolveActor(context);
  if (actor.ok || actor.error.ok) {
    return null;
  }
  return actor.error.message;
}

/** A context over lain's room desk, with her account's Matrix identity replaced by {@link matrix}. */
function contextWith(
  matrix: AccountMatrix | null,
  overrides: Partial<CommandContext> = {},
): CommandContext {
  const desk = roomDesk();
  const state = appReducer(desk, {
    type: 'accounts',
    accounts: [{ ...ACCOUNT, matrix }],
    activeKey: ACCOUNT.key,
  });
  return fakeCommandContext({ state, windows: state.windows, ...overrides });
}

describe(resolveActor, () => {
  it('refuses with /matrix enable when the account has no Matrix identity, sending nothing', () => {
    const sent = homeserver();

    const message = refusal(contextWith(null));

    expect(message).toBe(
      '@lain@wired.example has no Matrix session. Type /matrix enable to set it up.',
    );
    expect(sent).toStrictEqual([]);
  });

  it('refuses when the instance has no matrix capability', () => {
    const state = appReducer(initialAppState(), {
      type: 'accounts',
      accounts: [ACCOUNT],
      activeKey: ACCOUNT.key,
    });

    const message = refusal(fakeCommandContext({ state, windows: state.windows }));

    expect(message).toBe("@lain@wired.example's server doesn't offer Matrix");
  });

  it('refuses when the account has an identity but no homeserver session', () => {
    const matrixSession = vi.fn<CommandContext['matrixSession']>().mockReturnValue(null);

    const message = refusal(contextWith(ACCOUNT.matrix ?? null, { matrixSession }));

    expect(message).toBe('This account has no Matrix homeserver');
  });

  it('acts through the session the context binds to the account', async () => {
    const request = vi.fn().mockResolvedValue(ok({}));
    const session = { baseUrl: 'https://wired.example', request };
    const matrixSession = vi.fn<CommandContext['matrixSession']>().mockReturnValue(session);

    const actor = resolveActor(contextWith(ACCOUNT.matrix ?? null, { matrixSession }));
    const bound = actor.ok ? actor.value.session : null;
    await bound?.request(WHOAMI);

    expect(matrixSession).toHaveBeenCalledExactlyOnceWith(ACCOUNT.key);
    expect(request).toHaveBeenCalledExactlyOnceWith(WHOAMI);
  });
});
