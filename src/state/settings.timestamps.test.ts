/** Tests for the `timestamps` setting (WFE-431, decision 15). */
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { SETTING_KEYS } from './settingKeys';
import { DEFAULT_SETTINGS, SettingsSchema, TIMESTAMP_STYLES } from './settings';

describe('the timestamps setting', () => {
  it('shows ages by default', () => {
    expect(DEFAULT_SETTINGS.timestamps).toBe('age');
    expect(TIMESTAMP_STYLES).toStrictEqual(['age', 'clock']);
  });

  it('is filled in for settings stored without it', () => {
    const old = { clockFormat: '12h', theme: 'lain' };

    expect(v.parse(SettingsSchema, old)).toStrictEqual({ ...DEFAULT_SETTINGS, ...old });
  });

  it('reads a chosen one back and refuses any other', () => {
    expect(v.parse(SettingsSchema, { timestamps: 'clock' }).timestamps).toBe('clock');
    expect(v.safeParse(SettingsSchema, { timestamps: 'never' }).success).toBe(false);
  });

  it('is listed by /set with its values', () => {
    const meta = SETTING_KEYS.find((entry) => entry.key === 'timestamps');

    expect(meta?.values).toStrictEqual(TIMESTAMP_STYLES);
  });
});
