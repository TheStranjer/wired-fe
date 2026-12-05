/**
 * Tests for `/notifications <filter>`: each word, the reactions gate, cycling,
 * placement, and the default `[` and `]` bindings.
 */
import { describe, expect, it, vi, type Mock } from 'vitest';

import { command } from './notifications';
import { capabilitiesOn } from '../../capabilities/testCapabilities';
import { NOTIFICATION_FILTERS, type NotificationFilter } from '../../lib/notificationFilter';
import { type AppState, initialAppState } from '../../state/appState';
import { type AppAction, appReducer } from '../../state/reducer';
import { accountOn, signedInOn } from '../../test/backendSessions';
import { fakeCommandContext } from '../../test/commandContext';
import { STATUS_WINDOW_ID, type WindowRef, windowId } from '../../windows/model';
import type { CommandContext } from '../types';

const ACCOUNT = accountOn('https://wired.example', 'lain');
const NOTIFS: WindowRef = { kind: 'notifications', accountKey: ACCOUNT.key, target: null };
const WINDOW = windowId(NOTIFS);
const WIRED = capabilitiesOn('wired', ['emojiReactions']);
const OPEN: AppAction = {
  type: 'windows',
  action: { type: 'open', ref: NOTIFS, title: 'notifs' },
};

/** The set-filter ask for {@link filter}. */
function set(filter: NotificationFilter) {
  return { type: 'setFilter', id: WINDOW, filter };
}

/** A session with the notifications window focused, filtered by {@link filter}. */
function focused(filter: NotificationFilter, capabilities = WIRED): AppState {
  const actions: AppAction[] = [
    ...signedInOn(ACCOUNT, capabilities),
    OPEN,
    { type: 'windows', action: { type: 'setFilter', id: WINDOW, filter } },
  ];
  return actions.reduce(appReducer, initialAppState());
}

/** A session signed in with the status window focused. */
function elsewhere(capabilities = WIRED): AppState {
  return signedInOn(ACCOUNT, capabilities).reduce(appReducer, initialAppState());
}

/** Run the command with {@link args} over {@link state}. */
async function run(
  args: string,
  state: AppState,
): Promise<{
  readonly outcome: Awaited<ReturnType<typeof command.run>>;
  readonly asked: Mock<CommandContext['dispatchWindows']>;
  readonly dispatch: Mock<CommandContext['dispatch']>;
}> {
  const asked: Mock<CommandContext['dispatchWindows']> = vi.fn();
  const dispatch: Mock<CommandContext['dispatch']> = vi.fn();
  const context = fakeCommandContext({ state, dispatchWindows: asked, dispatch });
  const outcome = await command.run(args, context);
  return { outcome, asked, dispatch };
}

describe('/notifications <filter>', () => {
  it.each(NOTIFICATION_FILTERS)('opens the window and sets %s', async (filter) => {
    const { outcome, asked } = await run(filter, elsewhere());

    expect(outcome).toStrictEqual({ ok: true });
    expect(asked.mock.calls.map(([action]) => action)).toStrictEqual([
      { type: 'open', ref: NOTIFS, title: 'notifs' },
      set(filter),
    ]);
  });

  it('only sets the filter of a focused notifications window, whatever the case', async () => {
    const { asked } = await run('Boosts', focused('all'));

    expect(asked.mock.calls).toStrictEqual([[set('boosts')]]);
  });

  it('places the window as --in says', async () => {
    const { asked, dispatch } = await run('polls --in vsplit', elsewhere());

    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'openPlaced', placement: 'vsplit' }),
    );
    expect(asked.mock.calls).toStrictEqual([[set('polls')]]);
  });

  it('refuses a bad --in', async () => {
    const { outcome, asked } = await run('polls --in nowhere', elsewhere());

    expect(outcome.ok).toBe(false);
    expect(asked).not.toHaveBeenCalled();
  });

  it('refuses reactions without the flag, saying why', async () => {
    const { outcome, asked } = await run('reactions', elsewhere(capabilitiesOn('mastodon', [])));

    expect(outcome).toStrictEqual({
      ok: false,
      message: "@lain's server (Mastodon) can't react to posts with emoji",
    });
    expect(asked).not.toHaveBeenCalled();
  });

  it('refuses with nobody signed in', async () => {
    const { outcome } = await run('mentions', initialAppState());

    expect(outcome).toStrictEqual({ ok: false, message: 'Not logged in. Type /connect' });
  });

  it('refuses a focused window whose account is gone', async () => {
    const { outcome } = await run('mentions', appReducer(initialAppState(), OPEN));

    expect(outcome.ok).toBe(false);
  });
});

describe('/notifications next|prev', () => {
  it.each([
    ['next', 'all', 'mentions'],
    ['prev', 'all', 'reactions'],
    ['next', 'reactions', 'all'],
    ['prev', 'boosts', 'mentions'],
  ] as const)('%s from %s sets %s', async (step, from, to) => {
    const { asked } = await run(step, focused(from));

    expect(asked.mock.calls).toStrictEqual([[set(to)]]);
  });

  it('skips reactions without the flag', async () => {
    const { asked } = await run('prev', focused('all', capabilitiesOn('mastodon', [])));

    expect(asked.mock.calls).toStrictEqual([[set('polls')]]);
  });

  it('needs a focused notifications window', async () => {
    const state = appReducer(elsewhere(), {
      type: 'windows',
      action: { type: 'activate', id: STATUS_WINDOW_ID },
    });
    const { outcome, asked } = await run('next', state);

    expect(outcome).toStrictEqual({
      ok: false,
      message: 'Focus a notifications window to cycle its filter',
    });
    expect(asked).not.toHaveBeenCalled();
  });

  it('is bound to [ and ] in navigation mode', () => {
    expect(command.bindings).toStrictEqual([
      { mode: 'navigation', chord: '[', args: 'prev' },
      { mode: 'navigation', chord: ']', args: 'next' },
    ]);
  });
});
