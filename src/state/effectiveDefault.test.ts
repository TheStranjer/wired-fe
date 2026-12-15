/**
 * Tests for the fallback rule of the default timeline: each timeline against
 * the flags and the consent it needs.
 */
import { describe, expect, it } from 'vitest';

import { effectiveDefault } from './effectiveDefault';
import { WIRED_CAPABILITIES, capabilitiesOn } from '../capabilities/testCapabilities';

const BARE = capabilitiesOn('mastodon', []);

describe(effectiveDefault, () => {
  it('is home with nothing chosen', () => {
    expect(effectiveDefault(null, WIRED_CAPABILITIES, null)).toBe('home');
  });

  it.each(['home', 'local', 'federated'] as const)('always shows %s', (timeline) => {
    expect(effectiveDefault(timeline, BARE, 'off')).toBe(timeline);
  });

  it.each([undefined, null, 'connected', 'learning', 'device'] as const)(
    'shows connected with the consent %s',
    (consent) => {
      expect(effectiveDefault('connected', WIRED_CAPABILITIES, consent)).toBe('connected');
    },
  );

  it('falls back from connected with the consent off', () => {
    expect(effectiveDefault('connected', WIRED_CAPABILITIES, 'off')).toBe('home');
  });

  it('falls back from connected on a server without it', () => {
    expect(effectiveDefault('connected', BARE, 'connected')).toBe('home');
  });

  it('shows trending where there are trends', () => {
    expect(effectiveDefault('trending', WIRED_CAPABILITIES, 'off')).toBe('trending');
  });

  it('falls back from trending without trends', () => {
    expect(effectiveDefault('trending', BARE, null)).toBe('home');
  });
});
