/**
 * Tests for learning the accounts' Connected consent: nothing before the
 * session has started, one question per account whose instance has the
 * Connected timeline, and a failure that leaves the consent unknown.
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { useConnectedConsent } from './useConnectedConsent';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { readConnectedConsent } from '../state/connectedConsentRead';
import { useAppState } from '../state/StateContext';
import { seeded } from '../test/appSessions';
import { accountOn, signedInOn } from '../test/backendSessions';
import { server } from '../test/server';

const WANDA = accountOn('https://wired.test', 'wanda');
const ALICE = accountOn('https://mastodon.test', 'alice');

/** Both accounts signed in and detected. */
const BOTH = [
  ...signedInOn(WANDA, WIRED_CAPABILITIES),
  ...signedInOn(ALICE, MASTODON_CAPABILITIES).slice(1),
  { type: 'accounts', accounts: [WANDA, ALICE], activeKey: WANDA.key },
] as const;

/** Answers the preferences of {@link WANDA}'s instance; the requests are counted. */
function serve(status = 200): { count: number } {
  const asked = { count: 0 };
  server.use(
    http.get(`${WANDA.origin}/api/v1/wired/timelines/connected/preferences`, () => {
      asked.count += 1;
      return HttpResponse.json({ consent: 'off' }, { status });
    }),
  );
  return asked;
}

/** The hook over both accounts, answering with the consents it has kept. */
function mount(ready: boolean) {
  return renderHook(
    (isReady: boolean) => {
      useConnectedConsent(isReady);
      return useAppState().connectedConsent;
    },
    { initialProps: ready, wrapper: seeded(BOTH) },
  );
}

describe(useConnectedConsent, () => {
  it('asks nothing before the session has started', () => {
    const asked = serve();

    const hook = mount(false);

    expect(asked.count).toBe(0);
    expect(hook.result.current.size).toBe(0);
  });

  it('keeps the consent of the account with a Connected timeline, asking once', async () => {
    const asked = serve();
    const hook = mount(true);
    await waitFor(() => {
      expect([...hook.result.current]).toStrictEqual([[WANDA.key, 'off']]);
    });

    hook.rerender(false);
    hook.rerender(true);

    expect(asked.count).toBe(1);
  });

  it('leaves the consent unknown when the server fails, without asking again', async () => {
    const asked = serve(500);
    const hook = mount(true);
    await waitFor(() => {
      expect(asked.count).toBe(1);
    });
    // A later request answers after the hook's own, so that failure has been handled by then.
    await act(async () => {
      await readConnectedConsent(WANDA, vi.fn());
    });

    hook.rerender(false);
    hook.rerender(true);

    expect(hook.result.current.size).toBe(0);
    expect(asked.count).toBe(2);
  });
});
