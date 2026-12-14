/**
 * Tests for the registry and the active account's Connected consent: `off`
 * takes the Connected commands away and leaves `/discover`; anything else,
 * unknown included, leaves them.
 */
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useAvailableRegistry } from './useAvailableRegistry';
import { WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import type { ConnectedConsentAction } from '../state/connectedConsent';
import type { AppAction } from '../state/reducer';
import { seeded } from '../test/appSessions';
import { accountOn, signedInOn } from '../test/backendSessions';

const WANDA = accountOn('https://wired.test', 'wanda');

/** The action that keeps {@link consent} for {@link WANDA}. */
function read(consent: ConnectedConsentAction['consent']): AppAction {
  return { type: 'connectedConsent', accountKey: WANDA.key, consent };
}

/** The registry after {@link actions}. */
function registryAfter(actions: readonly AppAction[]) {
  return renderHook(() => useAvailableRegistry(), { wrapper: seeded(actions) }).result.current;
}

describe('useAvailableRegistry and Connected consent', () => {
  it('hides the Connected commands while the consent is off, keeping /discover', () => {
    const registry = registryAfter([...signedInOn(WANDA, WIRED_CAPABILITIES), read('off')]);

    expect(registry.byName.has('connected')).toBe(false);
    expect(registry.byName.has('less')).toBe(false);
    expect(registry.byName.has('discover')).toBe(true);
  });

  it.each([
    ['unknown', []],
    ['never chosen', [read(null)]],
    ['learning', [read('learning')]],
  ])('keeps /connected while the consent is %s', (_name, actions) => {
    const registry = registryAfter([...signedInOn(WANDA, WIRED_CAPABILITIES), ...actions]);

    expect(registry.byName.has('connected')).toBe(true);
  });

  it('has nothing to narrow while the instance is unknown', () => {
    const registry = registryAfter([...signedInOn(WANDA, null), read('off')]);

    expect(registry.byName.has('connected')).toBe(false);
  });
});
