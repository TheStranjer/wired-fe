/**
 * What `/set` knows about a knob's value (./defs/set and ./setChoices): how
 * the value reads and which words an enum knob takes on the active backend.
 */

import { shown } from './booleanWords';
import type { Capabilities } from '../capabilities/capabilities';
import { availableVisibilities } from '../capabilities/visibilities';
import { formatListenMaxAge } from '../state/listenAge';
import type { EnumSettingKey, SettingKey } from '../state/settingKeys';
import type { Settings } from '../state/settings';

/** How the value of {@link key} reads in {@link settings}. */
export function valueWord(settings: Settings, key: SettingKey['key']): string {
  return key === 'listenMaxAge' ? formatListenMaxAge(settings.listenMaxAge) : shown(settings[key]);
}

/**
 * The words {@link meta} takes for a backend with {@link capabilities}: its
 * values, but `local` of `defaultVisibility` only where the instance has it.
 */
export function wordsFor(
  capabilities: Capabilities | null,
  meta: EnumSettingKey,
): readonly string[] {
  return meta.key === 'defaultVisibility' ? availableVisibilities(capabilities) : meta.values;
}
