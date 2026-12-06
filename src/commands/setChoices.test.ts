/**
 * Tests for the argument choices of `/set` (WFE-483): `/set ` lists every
 * setting and `openIn.<kind>` with descriptions and tooltips, `/set <key> `
 * lists the words the key takes with the current one marked, and a free-form
 * knob or a third word offers nothing.
 */
import { describe, expect, it } from 'vitest';

import { argumentProvider } from './argumentProvider';
import type { ChoiceContext } from './choiceTypes';
import { type Described, type Provider, startCompletion } from './complete';
import { command as set } from './defs/set';
import { buildRegistry } from './registry';
import { setChoices } from './setChoices';
import type { Capabilities } from '../capabilities/capabilities';
import { MASTODON_CAPABILITIES, WIRED_CAPABILITIES } from '../capabilities/testCapabilities';
import { initialAppState } from '../state/appState';
import { PLACEABLE_KINDS } from '../state/placement';
import { SETTING_KEYS } from '../state/settingKeys';
import { DEFAULT_SETTINGS, type Settings } from '../state/settings';

/** The context of a session with {@link settings} on a backend with {@link capabilities}. */
function contextOf(
  settings: Partial<Settings> = {},
  capabilities: Capabilities | null = WIRED_CAPABILITIES,
): ChoiceContext {
  return { capabilities, state: initialAppState({ ...DEFAULT_SETTINGS, ...settings }) };
}

/** The provider over the real `/set` for {@link context}. */
function providerOf(context: ChoiceContext): Provider {
  const built = buildRegistry([set]);
  if (!built.ok) {
    throw new Error(built.error);
  }
  return argumentProvider(built.value, context);
}

/** Every candidate Tab would cycle through for {@link text}. */
function candidates(text: string, context: ChoiceContext = contextOf()): readonly string[] {
  return startCompletion(text, text.length, [providerOf(context)])?.state.candidates ?? [];
}

/** What the row of {@link word} after {@link before} says. */
function row(
  word: string,
  before: string,
  context: ChoiceContext = contextOf(),
): Described | undefined {
  return providerOf(context).describe?.(word, before);
}

describe('/set choices for the key', () => {
  it('lists every setting and every openIn kind', () => {
    const words = candidates('/set ');

    expect(words).toHaveLength(SETTING_KEYS.length + PLACEABLE_KINDS.length);
    expect(words).toContain('openIn.profile');
  });

  it('describes every setting by its description, with a tooltip', () => {
    const rows = SETTING_KEYS.map((meta) => row(meta.key, '/set '));

    expect(rows.map((one) => one?.description)).toStrictEqual(
      SETTING_KEYS.map((meta) => meta.description),
    );
    expect(rows.filter((one) => one?.detail?.startsWith('Now ') !== true)).toStrictEqual([]);
  });

  it('describes openIn.<kind> as where that kind of window opens', () => {
    expect(row('openIn.profile', '/set ')).toStrictEqual({
      word: 'openIn.profile',
      label: 'openIn.profile',
      description: 'Where profile windows open',
      detail:
        'Now default. Takes here|vsplit|split|float|hidden|default. A profile window with no choice of its own opens where openIn says.',
    });
  });

  it('completes a prefix, and through the alias', () => {
    expect(candidates('/set rep')).toStrictEqual(['replyIn', 'replyMentionsInBody']);
    expect(candidates('/settings REP')).toStrictEqual(['replyIn', 'replyMentionsInBody']);
    expect(candidates('/set openIn.th')).toStrictEqual(['openIn.thread']);
  });

  it('tells the current value and the words in the tooltip of a key', () => {
    expect(row('replyIn', '/set ')?.detail).toBe(
      'Now float. Takes here|vsplit|split|float|hidden.',
    );
    expect(row('avatars', '/set ')?.detail).toBe('Now on. Takes on|off|true|false|yes|no.');
    expect(row('listenMaxAge', '/set ')?.detail).toBe(
      'Now 2d. Takes an age: 30m, 5h or 2d (1 to 99, then m, h or d).',
    );
  });

  it('names the placement a kind has of its own as its current one', () => {
    const context = contextOf({ openInByKind: { profile: 'vsplit' } });

    expect(row('openIn.profile', '/set ', context)?.detail).toContain('Now vsplit.');
  });

  it('leaves out local from the words of defaultVisibility off a backend without it', () => {
    expect(row('defaultVisibility', '/set ', contextOf({}, MASTODON_CAPABILITIES))?.detail).toBe(
      'Now public. Takes public|unlisted|private|direct.',
    );
  });
});

describe('/set choices for the value', () => {
  it('lists the five placements of replyIn, described, with the current one marked', () => {
    expect(candidates('/set replyIn ')).toStrictEqual([
      'float',
      'here',
      'hidden',
      'split',
      'vsplit',
    ]);
    expect(row('float', '/set replyIn ')).toMatchObject({
      description: 'In a floating window (current)',
      detail: expect.stringContaining('float') as unknown,
    });
    expect(row('here', '/set replyIn ')).toMatchObject({ description: 'In the focused pane' });
    expect(
      ['vsplit', 'split', 'hidden'].map((word) => row(word, '/set replyIn ')?.description),
    ).toStrictEqual(['Beside the focused pane', 'Under the focused pane', 'Opened but not shown']);
  });

  it('lists the placements and default for openIn.<kind>, marking the current', () => {
    expect(candidates('/set openIn.profile ')).toStrictEqual([
      'default',
      'float',
      'here',
      'hidden',
      'split',
      'vsplit',
    ]);
    expect(row('default', '/set openIn.profile ')?.description).toBe(
      'Follow the openIn setting (current)',
    );
    expect(row('default', '/set openIn.profile ')?.detail).toContain('openIn');

    const context = contextOf({ openInByKind: { profile: 'vsplit' } });

    expect(row('vsplit', '/set openIn.profile ', context)?.description).toBe(
      'Beside the focused pane (current)',
    );
    expect(row('default', '/set openIn.profile ', context)?.description).toBe(
      'Follow the openIn setting',
    );
  });

  it('lists the words of a switch, marking the current one', () => {
    expect(candidates('/set avatars ')).toStrictEqual(['false', 'no', 'off', 'on', 'true', 'yes']);
    expect(row('on', '/set avatars ')).toStrictEqual({
      word: 'on',
      label: 'on',
      description: 'Turn it on (current)',
    });
    expect(row('no', '/set avatars ')?.description).toBe('Turn it off');
    expect(row('off', '/set effects ')?.description).toBe('Turn it off (current)');
  });

  it('lists the words of the other enums, each described', () => {
    expect(candidates('/set theme ')).toStrictEqual(['bnet', 'lain', 'wired']);
    expect(row('wired', '/set theme ')?.description).toBe(
      'The default: near-black and grey-white with a lime accent (current)',
    );
    expect(row('lain', '/set theme ')).not.toHaveProperty('detail');
    expect(candidates('/set density ')).toStrictEqual(['cards', 'lines']);
  });

  it('offers local only where the backend has it', () => {
    expect(candidates('/set defaultVisibility ')).toContain('local');
    expect(
      candidates('/set defaultVisibility ', contextOf({}, MASTODON_CAPABILITIES)),
    ).toStrictEqual(['direct', 'private', 'public', 'unlisted']);
  });

  it('filters the words by prefix', () => {
    expect(candidates('/set replyIn v')).toStrictEqual(['vsplit']);
  });

  it('offers nothing for a free-form key, an unknown key or kind, or a third word', () => {
    expect(setChoices(['listenMaxAge'], contextOf())).toStrictEqual([]);
    expect(setChoices(['nope'], contextOf())).toStrictEqual([]);
    expect(setChoices(['openIn.nope'], contextOf())).toStrictEqual([]);
    expect(setChoices(['theme', 'lain'], contextOf())).toStrictEqual([]);
    expect(candidates('/set listenMaxAge ')).toStrictEqual([]);
  });
});
