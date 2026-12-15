/**
 * Tests for opening the default timeline at startup (WFE-502), on fake timers
 * and MSW: the shared choice opens and focuses its window when the account can
 * show it, otherwise nothing opens; the flag is cleared every time; and the
 * hook waits for detection and for a Connected server's consent.
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CONSENT_WAIT_MS } from './defaultTimelineReady';
import { appStores } from './stores';
import { useDefaultTimeline } from './useDefaultTimeline';
import type { Capabilities } from '../capabilities/capabilities';
import {
  MASTODON_CAPABILITIES,
  WIRED_CAPABILITIES,
  capabilitiesOn,
} from '../capabilities/testCapabilities';
import { writeLocalDefault } from '../state/localDefaultTimeline';
import type { AppAction } from '../state/reducer';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { activeWindow } from '../windows/model';
import { seeded } from '../test/appSessions';
import { accountOn, signedInOn } from '../test/backendSessions';
import { server } from '../test/server';

const WANDA = accountOn('https://wired.test', 'wanda');

const PENDING = { type: 'defaultTimelinePending', pending: true } as const;

const URL = `${WANDA.origin}/api/v1/pleroma/settings/wired`;

/** A Wired with a settings store and the Connected and trending flags. */
const WITH_STORE: Capabilities = capabilitiesOn('wired', ['settingsStore']);

/** The shared store answering {@link status} with {@link body}; the requests are counted. */
function serve(status: number, body: object): { count: number } {
  const asked = { count: 0 };
  server.use(
    http.get(URL, () => {
      asked.count += 1;
      return HttpResponse.json(body, { status });
    }),
  );
  return asked;
}

/** The hook over a session of {@link actions}, answering with the app state and its dispatch. */
function mount(actions: readonly AppAction[]) {
  return renderHook(
    () => {
      useDefaultTimeline();
      return { state: useAppState(), dispatch: useAppDispatch() };
    },
    { wrapper: seeded(actions) },
  );
}

/** Consent {@link consent} for {@link WANDA}. */
function consentOf(consent: 'off' | 'connected' | null): AppAction {
  return { type: 'connectedConsent', accountKey: WANDA.key, consent };
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe(useDefaultTimeline, () => {
  it('opens and focuses the shared default, then clears the flag', async () => {
    serve(200, { default_timeline: 'connected' });
    const hook = mount([...signedInOn(WANDA, WIRED_CAPABILITIES), consentOf('connected'), PENDING]);

    await waitFor(() => {
      expect(hook.result.current.state.defaultTimelinePending).toBe(false);
    });

    expect(activeWindow(hook.result.current.state.windows).ref.kind).toBe('connected');
  });

  it('opens nothing for trending on a server without trends, and clears the flag', async () => {
    serve(200, { default_timeline: 'trending' });
    const hook = mount([...signedInOn(WANDA, WITH_STORE), PENDING]);
    const before = hook.result.current.state.windows;

    await waitFor(() => {
      expect(hook.result.current.state.defaultTimelinePending).toBe(false);
    });

    expect(hook.result.current.state.windows).toBe(before);
  });

  it('opens nothing for connected when the consent is off', async () => {
    serve(200, { default_timeline: 'connected' });
    const hook = mount([...signedInOn(WANDA, WIRED_CAPABILITIES), consentOf('off'), PENDING]);
    const before = hook.result.current.state.windows;

    await waitFor(() => {
      expect(hook.result.current.state.defaultTimelinePending).toBe(false);
    });

    expect(hook.result.current.state.windows).toBe(before);
  });

  it('opens a local default on a server without a settings store', async () => {
    writeLocalDefault(appStores().settings, WANDA.key, 'local');
    const hook = mount([...signedInOn(WANDA, MASTODON_CAPABILITIES), PENDING]);

    await waitFor(() => {
      expect(hook.result.current.state.defaultTimelinePending).toBe(false);
    });

    expect(activeWindow(hook.result.current.state.windows).ref.kind).toBe('local');
  });

  it('clears the flag when the read fails', async () => {
    serve(500, {});
    const hook = mount([...signedInOn(WANDA, WITH_STORE), PENDING]);
    const before = hook.result.current.state.windows;

    await waitFor(() => {
      expect(hook.result.current.state.defaultTimelinePending).toBe(false);
    });

    expect(hook.result.current.state.windows).toBe(before);
  });

  it('does nothing and asks nothing while the flag is false', () => {
    const asked = serve(200, { default_timeline: 'local' });

    const hook = mount(signedInOn(WANDA, WITH_STORE));

    expect(asked.count).toBe(0);
    expect(hook.result.current.state.defaultTimelinePending).toBe(false);
  });

  it('waits for the instance to be detected', async () => {
    const asked = serve(200, { default_timeline: 'local' });
    const hook = mount([...signedInOn(WANDA, null), PENDING]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CONSENT_WAIT_MS * 2);
    });

    expect(asked.count).toBe(0);

    act(() => {
      hook.result.current.dispatch({
        type: 'profile',
        profile: { origin: WANDA.origin, title: 'Test', capabilities: WITH_STORE },
      });
    });

    await waitFor(() => {
      expect(hook.result.current.state.defaultTimelinePending).toBe(false);
    });

    expect(activeWindow(hook.result.current.state.windows).ref.kind).toBe('local');
  });

  it('waits for a Connected server’s consent, then gives up after five seconds', async () => {
    const asked = serve(200, { default_timeline: 'connected' });
    const hook = mount([...signedInOn(WANDA, WIRED_CAPABILITIES), PENDING]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CONSENT_WAIT_MS - 1000);
    });

    expect(asked.count).toBe(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    await waitFor(() => {
      expect(hook.result.current.state.defaultTimelinePending).toBe(false);
    });

    expect(activeWindow(hook.result.current.state.windows).ref.kind).toBe('connected');
  });
});
