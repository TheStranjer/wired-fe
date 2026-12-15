/**
 * Tests for the connected window's impressions: a learning account's dwell is
 * sampled every second and sent once a minute, when the page hides and when
 * the window goes or stops learning; nothing is measured otherwise.
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type ConnectedImpressions, useImpressions } from './useImpressions';
import { getPreferences } from '../../api/endpoints/connectedPreferences';
import type { ConnectedConsent } from '../../api/schemas/connectedPreferences';
import { useAppDispatch } from '../../state/StateContext';
import { seeded } from '../../test/appSessions';
import { LAIN } from '../../test/bookmarkDesk';
import { consenting, reportOf, serveImpressions } from '../../test/impressions';

/** The hook for lain at `consent`, with the app's dispatch beside it. */
function mount(consent: ConnectedConsent) {
  return renderHook(() => ({ impressions: useImpressions(LAIN.key), dispatch: useAppDispatch() }), {
    wrapper: seeded(consenting(consent)),
  });
}

/** The scrollback reports that post 7 is on screen. */
function see(impressions: ConnectedImpressions): void {
  impressions.tracking?.onSeen('follow', () => ['7']);
}

/** Let `ms` of fake time pass. */
async function pass(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

/** Wait out a later request, so a report already sent has arrived. */
async function settle(): Promise<void> {
  await act(async () => {
    await getPreferences(LAIN);
  });
}

/** The page turns `visibility` and says so. */
function turn(visibility: DocumentVisibilityState): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibility);
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

describe(useImpressions, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sends the dwell of what was on screen once a minute', async () => {
    const sent = serveImpressions();
    const hook = mount('learning');
    // A tick before the scrollback has reported anything sees nothing.
    await pass(1000);
    see(hook.result.current.impressions);

    await pass(3000);
    await settle();

    expect(sent).toStrictEqual([]);

    await pass(56_000);
    await settle();

    // The upload timer fires before the sampling tick of the same instant: 58 steps count.
    expect(sent).toStrictEqual([reportOf('7', 58_000)]);

    // Send what that tick added now, so it cannot reach the next test's server.
    hook.unmount();
    await settle();
  });

  it('counts nothing while the tab is not attended', async () => {
    const sent = serveImpressions();
    const hook = mount('learning');
    act(() => {
      hook.result.current.dispatch({ type: 'tabAttention', attended: false });
    });
    see(hook.result.current.impressions);

    await pass(60_000);
    await settle();

    expect(sent).toStrictEqual([]);
  });

  it('does nothing for an account that is not learning', async () => {
    const sent = serveImpressions();
    const hook = mount('connected');
    const { tracking, opened } = hook.result.current.impressions;

    opened('7', 'link');

    expect(tracking).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);

    turn('hidden');
    hook.unmount();
    await settle();

    expect(sent).toStrictEqual([]);
  });

  it('sends at once when the page is hidden, not when it shows', async () => {
    const sent = serveImpressions();
    const hook = mount('learning');
    see(hook.result.current.impressions);
    await pass(2000);

    turn('visible');
    await settle();

    expect(sent).toStrictEqual([]);

    turn('hidden');
    await settle();

    expect(sent).toStrictEqual([reportOf('7', 2000)]);
  });

  it('sends what is left when the window goes, and stops its timers', async () => {
    const sent = serveImpressions();
    const hook = mount('learning');
    see(hook.result.current.impressions);
    await pass(2000);

    hook.unmount();
    await settle();

    expect(sent).toStrictEqual([reportOf('7', 2000)]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('sends what is left when the account stops learning', async () => {
    const sent = serveImpressions();
    const hook = mount('learning');
    see(hook.result.current.impressions);
    await pass(2000);

    act(() => {
      hook.result.current.dispatch({
        type: 'connectedConsent',
        accountKey: LAIN.key,
        consent: 'connected',
      });
    });
    await settle();

    expect(sent).toStrictEqual([reportOf('7', 2000)]);
    expect(hook.result.current.impressions.tracking).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });
});
