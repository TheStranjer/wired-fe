/**
 * Tests for the argument choices of `/vis` and its alias (WFE-486): the first
 * argument offers the audiences, each described, `local` only on a backend
 * with `localOnlyPosts`, and nothing completes after the audience.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import type { ChoiceContext } from './choiceTypes';
import { type Provider, startCompletion } from './complete';
import { command as vis } from './defs/vis';
import { buildRegistry } from './registry';
import type { Capabilities } from '../capabilities/capabilities';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';

/** The provider over the real `/vis` on a backend with {@link capabilities}. */
function providerOn(capabilities: Capabilities | null): Provider {
  const built = buildRegistry([vis]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  const context: ChoiceContext = { capabilities, state: initialAppState() };
  return argumentProvider(built.value, context);
}

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(
  text: string,
  capabilities: Capabilities | null = WIRED_CAPABILITIES,
): readonly string[] {
  return startCompletion(text, text.length, [providerOn(capabilities)])?.state.candidates ?? [];
}

describe('/vis choices', () => {
  it('offers every audience on a backend with instance-only posts', () => {
    expect(candidates('/vis ')).toStrictEqual(['direct', 'local', 'private', 'public', 'unlisted']);
    expect(candidates('/vis pu')).toStrictEqual(['public']);
  });

  it('leaves out local where the backend has no instance-only posts', () => {
    expect(candidates('/vis ', MASTODON_CAPABILITIES)).toStrictEqual([
      'direct',
      'private',
      'public',
      'unlisted',
    ]);
    expect(candidates('/vis l', MASTODON_CAPABILITIES)).toStrictEqual([]);
  });

  it('leaves out local while the backend is unknown', () => {
    expect(candidates('/vis ', null)).not.toContain('local');
  });

  it('answers to the alias too', () => {
    expect(candidates('/visibility di')).toStrictEqual(['direct']);
  });

  it('offers nothing after the audience, where the text goes', () => {
    expect(candidates('/vis public h')).toStrictEqual([]);
  });

  it('describes every audience', () => {
    const provider = providerOn(WIRED_CAPABILITIES);

    for (const word of candidates('/vis ')) {
      expect(provider.describe?.(word, '/vis ')?.description).toMatch(/\S/u);
    }
  });

  it('describes the audiences in their own words', () => {
    const provider = providerOn(WIRED_CAPABILITIES);

    expect(provider.describe?.('direct', '/vis ')?.description).toBe('Only the people mentioned');
    expect(provider.describe?.('private', '/vis ')?.detail).toBe(
      'What Mastodon calls followers-only. /vis followers means the same.',
    );
    expect(provider.describe?.('local', '/vis ')?.description).toBe(
      'Only people on your own instance',
    );
  });

  it('does not describe a word that is not offered', () => {
    expect(providerOn(MASTODON_CAPABILITIES).describe?.('local', '/vis ')).toBeUndefined();
  });
});
