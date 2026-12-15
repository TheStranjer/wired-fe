/**
 * Tests for when the default timeline can be chosen (WFE-502): not before
 * detection, not before a Connected server's consent is known, ready without
 * Connected, and ready once the consent wait has run out.
 */
import { describe, expect, it } from 'vitest';

import { CONSENT_WAIT_MS, readiness } from './defaultTimelineReady';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { stateAfter } from '../test/appSessions';
import { accountOn, signedInOn } from '../test/backendSessions';

const WANDA = accountOn('https://wired.test', 'wanda');

const CLOCK = { now: 1000, since: 1000 };

describe(readiness, () => {
  it('waits before the instance is detected', () => {
    const state = stateAfter(signedInOn(WANDA, null));

    expect(readiness(state, WANDA.key, CLOCK)).toBe('wait');
  });

  it('waits for the consent of a Connected server', () => {
    const state = stateAfter(signedInOn(WANDA, WIRED_CAPABILITIES));

    expect(readiness(state, WANDA.key, CLOCK)).toBe('wait');
  });

  it('is ready once the consent is known, chosen or not', () => {
    const never = { type: 'connectedConsent', accountKey: WANDA.key, consent: null } as const;
    const state = stateAfter([...signedInOn(WANDA, WIRED_CAPABILITIES), never]);

    expect(readiness(state, WANDA.key, CLOCK)).toBe('ready');
  });

  it('is ready without a Connected timeline', () => {
    const state = stateAfter(signedInOn(WANDA, MASTODON_CAPABILITIES));

    expect(readiness(state, WANDA.key, CLOCK)).toBe('ready');
  });

  it('is ready once the consent has been waited for long enough', () => {
    const state = stateAfter(signedInOn(WANDA, WIRED_CAPABILITIES));

    expect(readiness(state, WANDA.key, { now: 1000 + CONSENT_WAIT_MS - 1, since: 1000 })).toBe(
      'wait',
    );
    expect(readiness(state, WANDA.key, { now: 1000 + CONSENT_WAIT_MS, since: 1000 })).toBe('ready');
  });
});
