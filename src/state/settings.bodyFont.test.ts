/**
 * Tests for the `bodyFont` setting (decision 16): mono until the reader chooses,
 * filled in for settings saved before it existed, read back when chosen and
 * refused when it names no face.
 */

import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS, SettingsSchema } from './settings';

describe('the body font setting', () => {
  it('defaults to mono', () => {
    expect(DEFAULT_SETTINGS.bodyFont).toBe('mono');
  });

  it('is filled in as mono for settings stored without it', () => {
    const old = { clockFormat: '12h', density: 'cards', theme: 'lain' };

    expect(v.parse(SettingsSchema, old).bodyFont).toBe('mono');
  });

  it('reads a chosen face back', () => {
    expect(v.parse(SettingsSchema, { bodyFont: 'prose' }).bodyFont).toBe('prose');
  });

  it('refuses a face it does not list', () => {
    expect(v.safeParse(SettingsSchema, { bodyFont: 'serif' }).success).toBe(false);
  });
});
