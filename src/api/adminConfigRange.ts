/**
 * The client's copy of what the server accepts for each `:wired :connected`
 * and `:wired :peer_crawl` subkey (decision 29), so a bad value is refused
 * without a request. A subkey not listed here is left to the server.
 */
import type { SettingValue } from './adminConfigWire';
import { t } from '../i18n/translate';

/** What one subkey accepts; numbers run from 0 to `max`. */
type Rule =
  | { readonly kind: 'switch' | 'mode' }
  | { readonly kind: 'integer' | 'number'; readonly max: number };

/** An on/off subkey. */
const SWITCH: Rule = { kind: 'switch' };

/** The accepted modes. */
const MODES: ReadonlySet<SettingValue> = new Set(['off', 'passive', 'crawl']);

/** The rule of every known subkey. */
const RULES: ReadonlyMap<string, Rule> = new Map<string, Rule>([
  ['mode', { kind: 'mode' }],
  ['text_embeddings', SWITCH],
  ['image_embeddings', SWITCH],
  ['learned_ranking', SWITCH],
  ['hourly_budget', { kind: 'integer', max: 10_000 }],
  ['frontier_cap', { kind: 'integer', max: 100_000 }],
  ['trend_fetch_top_n', { kind: 'integer', max: 40 }],
  ['refresh_hourly_budget', { kind: 'integer', max: 10_000 }],
  ['refresh_sample_ratio', { kind: 'number', max: 1 }],
]);

/** Whether {@link value} is a number from 0 to {@link max}. */
function isWithin(value: SettingValue, max: number): boolean {
  return typeof value === 'number' && value >= 0 && value <= max;
}

/** Why {@link value} breaks {@link rule}, or null when it does not. */
function refusal(rule: Rule, subkey: string, value: SettingValue): string | null {
  switch (rule.kind) {
    case 'switch':
      return typeof value === 'boolean' ? null : t('api.admin_config.boolean', { subkey });
    case 'mode':
      return MODES.has(value) ? null : t('api.admin_config.mode', { subkey });
    case 'integer':
      return Number.isInteger(value) && isWithin(value, rule.max)
        ? null
        : t('api.admin_config.integer_range', { subkey, max: String(rule.max) });
    case 'number':
      return isWithin(value, rule.max)
        ? null
        : t('api.admin_config.number_range', { subkey, max: String(rule.max) });
  }
}

/** The message refusing {@link value} for {@link subkey}, or null when it may be sent. */
export function rangeRefusal(subkey: string, value: SettingValue): string | null {
  const rule = RULES.get(subkey);
  return rule === undefined ? null : refusal(rule, subkey, value);
}
