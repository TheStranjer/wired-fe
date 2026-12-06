/**
 * Tests that every word an enum knob of `/set` takes is described (WFE-483):
 * each value of each enum setting has a one-line description, no doc is left
 * over for a word the knob does not take, and a detail is there where given.
 */
import { describe, expect, it } from 'vitest';

import { type EnumSettingKey, SETTING_KEYS } from './settingKeys';
import { PLACEMENT_DOCS, THEME_DOCS } from './settingValueDocs';

/** Every enum setting. */
const ENUMS: readonly EnumSettingKey[] = SETTING_KEYS.filter((meta) => meta.kind === 'enum');

/** The `key value` of each value of {@link meta} that has no description. */
function undescribed(meta: EnumSettingKey): readonly string[] {
  return meta.values
    .filter((value) => !/\S/u.test(meta.valueDocs[value]?.description ?? ''))
    .map((value) => `${meta.key} ${value}`);
}

/** The words {@link meta} describes but does not take. */
function extra(meta: EnumSettingKey): readonly string[] {
  return Object.keys(meta.valueDocs).filter((word) => !meta.values.includes(word));
}

describe('the descriptions of setting values', () => {
  it('describes every value of every enum setting', () => {
    expect(ENUMS.length).toBeGreaterThan(0);
    expect(ENUMS.flatMap(undescribed)).toStrictEqual([]);
  });

  it('describes no word an enum setting does not take', () => {
    expect(ENUMS.flatMap(extra)).toStrictEqual([]);
  });

  it('gives a placement a detail and a theme none', () => {
    expect(PLACEMENT_DOCS.vsplit.detail).toContain('side by side');
    expect(THEME_DOCS.lain.detail).toBeUndefined();
  });
});
