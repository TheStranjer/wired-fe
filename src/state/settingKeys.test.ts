/**
 * Tests for the SETTING_KEYS metadata /set lists and checks itself against:
 * every visible knob the type names, exactly once, with its values and
 * description, and the hidden ones among none of them.
 */

import { describe, expect, it } from 'vitest';

import { SETTING_KEYS } from './settingKeys';
import {
  BODY_FONTS,
  CLOCK_FORMATS,
  DEFAULT_SETTINGS,
  type Settings,
  THEMES,
  VISIBILITIES,
} from './settings';

describe('the setting metadata /set reads', () => {
  it('names every listed knob of the type exactly once, in a stable order', () => {
    const keys = SETTING_KEYS.map((meta) => meta.key);
    const listed: (keyof Settings)[] = [
      'avatars',
      'bodyFont',
      'clockFormat',
      'defaultVisibility',
      'density',
      'effects',
      'expandMedia',
      'images',
      'listenMaxAge',
      'listenSources',
      'listens',
      'openIn',
      'replyIn',
      'replyMentionsInBody',
      'theme',
      'timestamps',
    ];

    expect([...keys].sort()).toStrictEqual(listed.sort());
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('keeps the key overrides out of the listing — /bind owns them', () => {
    const keys = SETTING_KEYS.map((meta) => meta.key);

    expect(Object.hasOwn(DEFAULT_SETTINGS, 'keyOverrides')).toBe(true);
    expect(keys).not.toContain('keyOverrides');
    expect(Object.hasOwn(DEFAULT_SETTINGS, 'feeds')).toBe(true);
    expect(keys).not.toContain('feeds');
  });

  it('keeps the stream flag out of the listing too', () => {
    const keys = SETTING_KEYS.map((meta) => meta.key);

    expect(Object.hasOwn(DEFAULT_SETTINGS, 'streamMade')).toBe(true);
    expect(keys).not.toContain('streamMade');
  });

  it('gives the eight enum knobs their values', () => {
    const enums = SETTING_KEYS.filter((meta) => meta.kind === 'enum');
    const keys = enums.map((meta) => meta.key);

    expect(keys).toStrictEqual([
      'bodyFont',
      'clockFormat',
      'defaultVisibility',
      'density',
      'openIn',
      'replyIn',
      'theme',
      'timestamps',
    ]);

    for (const meta of enums) {
      expect(meta.values?.length).toBeGreaterThan(0);
      expect(meta.description.length).toBeGreaterThan(0);
    }
  });

  it('gives the seven boolean knobs no values and a description', () => {
    const booleans = SETTING_KEYS.filter((meta) => meta.kind === 'boolean');
    const keys = booleans.map((meta) => meta.key);

    expect(keys).toStrictEqual([
      'avatars',
      'effects',
      'expandMedia',
      'images',
      'listenSources',
      'listens',
      'replyMentionsInBody',
    ]);

    for (const meta of booleans) {
      expect(meta.values).toBeUndefined();
      expect(meta.description.length).toBeGreaterThan(0);
    }
  });

  it('lists the body fonts as the body font knob’s values', () => {
    const meta = SETTING_KEYS.find((entry) => entry.key === 'bodyFont');

    expect(meta?.values).toStrictEqual(BODY_FONTS);
  });

  it('lists exactly the values the schema accepts', () => {
    const byKey = new Map(SETTING_KEYS.map((meta) => [meta.key, meta.values]));

    expect(byKey.get('clockFormat')).toStrictEqual(CLOCK_FORMATS);
    expect(byKey.get('defaultVisibility')).toStrictEqual(VISIBILITIES);
    expect(byKey.get('effects')).toBeUndefined();
    expect(byKey.get('expandMedia')).toBeUndefined();
    expect(byKey.get('theme')).toStrictEqual(THEMES);
  });
});
