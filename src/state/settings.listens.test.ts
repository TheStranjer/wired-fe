/** Tests for the `listens` and `listenMaxAge` settings (WFE-444, decision 23). */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { sameSettings } from './sameSettings';
import { DEFAULT_SETTINGS, SettingsSchema } from './settings';

describe('the listen settings', () => {
  it('show listens up to two days old by default', () => {
    expect(DEFAULT_SETTINGS.listens).toBe(true);
    expect(DEFAULT_SETTINGS.listenMaxAge).toStrictEqual({ amount: 2, unit: 'days' });
  });

  it('name the app a listen was played in by default', () => {
    expect(DEFAULT_SETTINGS.listenSources).toBe(true);
    expect(v.parse(SettingsSchema, { listens: false }).listenSources).toBe(true);
  });

  it('are filled in for settings stored without them', () => {
    const old = { clockFormat: '12h', theme: 'lain' };

    expect(v.parse(SettingsSchema, old)).toStrictEqual({ ...DEFAULT_SETTINGS, ...old });
  });

  it('are read back as chosen', () => {
    const chosen = {
      listens: false,
      listenSources: false,
      listenMaxAge: { amount: 30, unit: 'minutes' },
    };

    expect(v.parse(SettingsSchema, chosen)).toStrictEqual({ ...DEFAULT_SETTINGS, ...chosen });
  });

  it('count as a change', () => {
    const off = { ...DEFAULT_SETTINGS, listens: false };
    const aged = { ...DEFAULT_SETTINGS, listenMaxAge: { amount: 1, unit: 'hours' as const } };

    const unsourced = { ...DEFAULT_SETTINGS, listenSources: false };

    expect(sameSettings(off, DEFAULT_SETTINGS)).toBe(false);
    expect(sameSettings(aged, DEFAULT_SETTINGS)).toBe(false);
    expect(sameSettings(unsourced, DEFAULT_SETTINGS)).toBe(false);
  });
});
