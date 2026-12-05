/**
 * Tests for the tab word of `/whois`: after a target it opens that profile on
 * the tab; alone it sets the focused profile window's tab.
 */
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { command } from './whois';
import { PROFILE_TABS } from '../../lib/profileTab';
import { initialAppState } from '../../state/appState';
import { appReducer } from '../../state/reducer';
import { accountOn, signedInOn } from '../../test/backendSessions';
import { fakeCommandContext } from '../../test/commandContext';
import { TEST_DATE, status } from '../../test/fixtures';
import { homeContext } from '../../test/homeWindow';
import { server } from '../../test/server';
import { type WindowRef, windowId } from '../../windows/model';
import type { CommandContext } from '../types';

const ORIGIN = 'https://wired.example';
const NINE_WIRE = {
  id: '9',
  username: 'nine',
  acct: 'nine@pleroma.example',
  display_name: 'Nine',
  created_at: TEST_DATE,
  note: '',
  url: 'https://pleroma.example/@nine',
  avatar: 'https://pleroma.example/avi.png',
  header: 'https://pleroma.example/banner.png',
  followers_count: 0,
  following_count: 0,
  statuses_count: 0,
};
const BY_NINE = status('n', { account: NINE_WIRE });

const ACCOUNT = accountOn(ORIGIN, 'lain');
const PROFILE: WindowRef = { kind: 'profile', accountKey: ACCOUNT.key, target: '9' };

/** A context whose focused window is nine's profile. */
function onProfile(overrides: Partial<CommandContext> = {}): CommandContext {
  const state = [
    ...signedInOn(ACCOUNT, null),
    { type: 'windows', action: { type: 'open', ref: PROFILE, title: '@nine' } } as const,
  ].reduce(appReducer, initialAppState());
  return fakeCommandContext({
    state,
    windows: state.windows,
    dispatchWindows: vi.fn(),
    ...overrides,
  });
}

describe('/whois with a tab word', () => {
  it.each(PROFILE_TABS)('opens the profile of a handle on %s', async (tab) => {
    server.use(http.get(`${ORIGIN}/api/v1/accounts/lookup`, () => HttpResponse.json(NINE_WIRE)));
    const context = homeContext([]);

    await expect(command.run(`@nine@pleroma.example ${tab}`, context)).resolves.toStrictEqual({
      ok: true,
    });

    expect(context.dispatchWindows).toHaveBeenCalledWith(expect.objectContaining({ tab }));
  });

  it.each(PROFILE_TABS)('alone sets the focused profile window to %s', async (tab) => {
    const context = onProfile();

    await expect(command.run(tab.toUpperCase(), context)).resolves.toStrictEqual({ ok: true });

    expect(context.dispatchWindows).toHaveBeenCalledExactlyOnceWith({
      type: 'setTab',
      id: windowId(PROFILE),
      tab,
    });
  });

  it('opens the selected author on the tab when no profile is focused', async () => {
    const context = homeContext([BY_NINE], 'n');

    await command.run('media', context);

    expect(context.dispatchWindows).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'open', tab: 'media' }),
    );
  });

  it('does not touch the focused window for a command placing its own', async () => {
    const context = onProfile({ placedByCaller: true });

    await expect(command.run('media', context)).resolves.toMatchObject({ ok: false });

    expect(context.dispatchWindows).not.toHaveBeenCalled();
  });
});
