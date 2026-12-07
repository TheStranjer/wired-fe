/**
 * Tests for the argument choices of `/whois` (and `/profile`, `/wi`) and
 * `/who` (WFE-486): the tab or list after the optional target or label, `edit`
 * as the first word of `/whois`, and `reactions` only where the backend has
 * emoji reactions.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import type { ChoiceContext } from './choiceTypes';
import { type Provider, startCompletion } from './complete';
import { command as who } from './defs/who';
import { command as whois } from './defs/whois';
import { buildRegistry } from './registry';
import type { Capabilities } from '../capabilities/capabilities';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';

/** The provider over the real `/whois` and `/who` on a backend with {@link capabilities}. */
function providerOn(capabilities: Capabilities | null): Provider {
  const built = buildRegistry([who, whois]);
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

describe('/whois choices', () => {
  it('offers edit and the tabs first', () => {
    expect(candidates('/whois ')).toStrictEqual(['edit', 'media', 'posts', 'replies']);
    expect(candidates('/profile r')).toStrictEqual(['replies']);
    expect(candidates('/wi e')).toStrictEqual(['edit']);
  });

  it('offers the tabs, not edit, after a target', () => {
    expect(candidates('/whois a3 ')).toStrictEqual(['media', 'posts', 'replies']);
    expect(candidates('/whois lain@wired.example m')).toStrictEqual(['media']);
  });

  it('offers nothing after a tab, after edit or after the target and the tab', () => {
    expect(candidates('/whois posts ')).toStrictEqual([]);
    expect(candidates('/whois edit ')).toStrictEqual([]);
    expect(candidates('/whois a3 posts ')).toStrictEqual([]);
  });

  it('does not use the --in placement as a target', () => {
    expect(candidates('/whois --in tab ')).toStrictEqual(['edit', 'media', 'posts', 'replies']);
  });

  it('describes edit', () => {
    const provider = providerOn(WIRED_CAPABILITIES);

    expect(provider.describe?.('edit', '/whois ')?.description).toBe('Edit your own profile');
    expect(provider.describe?.('edit', '/whois ')?.detail).toBe(
      '/profile edit opens the editor of your own profile instead of showing one.',
    );
  });

  it('describes the tabs', () => {
    const provider = providerOn(WIRED_CAPABILITIES);

    expect(provider.describe?.('posts', '/whois a3 ')?.description).toBe('Their posts');
    expect(provider.describe?.('replies', '/whois a3 ')?.description).toBe(
      'Their posts and replies',
    );
    expect(provider.describe?.('media', '/whois a3 ')?.description).toBe('Their posts with media');
  });
});

describe('/who choices', () => {
  it('offers every list first and after a label', () => {
    expect(candidates('/who ')).toStrictEqual(['boosts', 'favs', 'reactions']);
    expect(candidates('/who a3 ')).toStrictEqual(['boosts', 'favs', 'reactions']);
    expect(candidates('/who a3 f')).toStrictEqual(['favs']);
  });

  it('offers reactions only where the backend has emoji reactions', () => {
    expect(candidates('/who ', MASTODON_CAPABILITIES)).toStrictEqual(['boosts', 'favs']);
    expect(candidates('/who a3 r', MASTODON_CAPABILITIES)).toStrictEqual([]);
    expect(candidates('/who ', null)).toStrictEqual(['boosts', 'favs']);
  });

  it('offers nothing after a list or after a label and a list', () => {
    expect(candidates('/who boosts ')).toStrictEqual([]);
    expect(candidates('/who a3 boosts ')).toStrictEqual([]);
  });

  it('describes every list', () => {
    const provider = providerOn(WIRED_CAPABILITIES);

    expect(provider.describe?.('favs', '/who ')?.description).toBe('Who favourited the post');
    expect(provider.describe?.('boosts', '/who ')?.description).toBe('Who boosted the post');
    expect(provider.describe?.('reactions', '/who ')?.description).toBe(
      'Who reacted to the post with an emoji',
    );
    expect(provider.describe?.('reactions', '/who ')?.detail).toBe(
      'Only servers with emoji reactions have this list.',
    );
  });
});
