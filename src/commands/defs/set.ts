/**
 * `/set [key [value]]` (decision 6, alias `/settings`): the reader's own knobs,
 * listed and turned from the command line, off the SETTING_KEYS metadata of
 * src/state/settings. No argument prints one `  key = value  — description`
 * line per setting; a key prints just its line; a key and a value turn the
 * knob — an enum must name one of its words, a boolean takes on/off/true/
 * false/yes/no and prints as on/off — dispatching the `settings` action and
 * printing `<key> = <value>` back; ./useSettingsPersistence stores the new
 * record. An unknown key answers `No setting <key>. Try /set`, a refused word
 * lists the words the knob takes, and a third word echoes the usage.
 * `openIn` is where new windows open (decision 13); `openIn.<kind>` is the
 * same per window kind (`/set openIn.thread vsplit`, `default` to take it
 * back), which ../setPlacement handles; `replyIn` is where the composer a
 * reply opens goes (WFE-244). The
 * `local` audience of `defaultVisibility` needs `localOnlyPosts` on the active
 * account's instance (WFE-172) and is not listed without it.
 */

import { requireFeature } from '../../capabilities/requireFeature';
import { availableVisibilities } from '../../capabilities/visibilities';
import { t } from '../../i18n/translate';
import { PLACEMENTS } from '../../state/placement';
import { capabilitiesFor } from '../../state/selectors';
import { SETTING_KEYS, type SettingKey } from '../../state/settingKeys';
import {
  BODY_FONTS,
  CLOCK_FORMATS,
  DENSITIES,
  type Settings,
  THEMES,
  TIMESTAMP_STYLES,
  VISIBILITIES,
} from '../../state/settings';
import { BOOLEAN_MEANINGS, BOOLEAN_WORDS, shown } from '../booleanWords';
import { OK, fail, syncRun } from '../outcome';
import { listKindPlacements, setPerKind } from '../setPlacement';
import type { CommandContext, CommandDefinition, CommandOutcome } from '../types';

/** The command's one form. */
function usage(): string {
  return t('commands.defs.set.usage');
}

/** One knob turned: the patch for the reducer and the word that prints. */
type Turn = { readonly patch: Partial<Settings>; readonly word: string };

/** Whether {@link raw} is one of {@link values}, narrowed to their type. */
function isOneOf<T extends string>(values: readonly T[], raw: string): raw is T {
  const words: readonly string[] = values;
  return words.includes(raw);
}

/** The listed line of {@link meta}, taken from {@link context}'s state. */
function listed(context: CommandContext, meta: SettingKey): string {
  return t('commands.defs.set.listed', {
    key: meta.key,
    value: shown(context.state.settings[meta.key]),
    description: meta.description,
  });
}

/** The listed keys whose value is a switch. */
type BooleanKey = 'avatars' | 'effects' | 'expandMedia' | 'images';

/** The listed keys whose value is one of a few words. */
type EnumKey = Exclude<SettingKey['key'], BooleanKey>;

/** The patch turning the boolean knob {@link key} to {@link value}. */
function booleanPatch(key: BooleanKey, value: boolean): Partial<Settings> {
  switch (key) {
    case 'avatars':
      return { avatars: value };
    case 'effects':
      return { effects: value };
    case 'expandMedia':
      return { expandMedia: value };
    case 'images':
      return { images: value };
  }
}

/** Turn a boolean knob: the word's meaning becomes the patch, printed as on or off. */
function booleanTurn(key: BooleanKey, raw: string): Turn | null {
  const value = BOOLEAN_MEANINGS.get(raw);
  if (value === undefined) {
    return null;
  }
  return { patch: booleanPatch(key, value), word: shown(value) };
}

/** Turns one enum knob to a word, or null when the knob does not list it. */
type Choose = (raw: string) => Turn | null;

/** The turner of a knob taking one of {@link values}: the word becomes the patch and prints as itself. */
function choice<T extends string>(
  values: readonly T[],
  patch: (value: T) => Partial<Settings>,
): Choose {
  return (raw) => (isOneOf(values, raw) ? { patch: patch(raw), word: raw } : null);
}

/** How each enum knob turns. */
const ENUM_TURNS: Readonly<Record<EnumKey, Choose>> = {
  bodyFont: choice(BODY_FONTS, (bodyFont) => ({ bodyFont })),
  clockFormat: choice(CLOCK_FORMATS, (clockFormat) => ({ clockFormat })),
  defaultVisibility: choice(VISIBILITIES, (defaultVisibility) => ({ defaultVisibility })),
  density: choice(DENSITIES, (density) => ({ density })),
  openIn: choice(PLACEMENTS, (openIn) => ({ openIn })),
  replyIn: choice(PLACEMENTS, (replyIn) => ({ replyIn })),
  theme: choice(THEMES, (theme) => ({ theme })),
  timestamps: choice(TIMESTAMP_STYLES, (timestamps) => ({ timestamps })),
};

/** Whether {@link key} is one of the on/off knobs. */
function isBooleanKey(key: SettingKey['key']): key is BooleanKey {
  const keys: readonly string[] = ['avatars', 'effects', 'expandMedia', 'images'];
  return keys.includes(key);
}

/** Turn {@link meta} to {@link raw}: the patch and print word, or null to refuse. */
function turnOf(meta: SettingKey, raw: string): Turn | null {
  const { key } = meta;
  if (isBooleanKey(key)) {
    return booleanTurn(key, raw);
  }
  return ENUM_TURNS[key](raw);
}

/** The words {@link meta} takes for the active account's backend: `local` only where it exists. */
function wordsFor(context: CommandContext, meta: SettingKey): readonly string[] | undefined {
  if (meta.key !== 'defaultVisibility') {
    return meta.values;
  }
  return availableVisibilities(capabilitiesFor(context.state, context.state.activeAccountKey));
}

/** Turn one knob: dispatch the patch and print the word, or refuse the value. */
function setOne(context: CommandContext, meta: SettingKey, raw: string): CommandOutcome {
  if (meta.key === 'defaultVisibility' && raw === 'local') {
    const local = requireFeature(context, context.state.activeAccountKey, 'localOnlyPosts');
    if (!local.ok) {
      return fail(local.error);
    }
  }
  const turned = turnOf(meta, raw);
  if (turned === null) {
    const words = wordsFor(context, meta);
    const list = words === undefined ? BOOLEAN_WORDS : words.join('|');
    return fail(t('commands.defs.set.takes', { key: meta.key, words: list }));
  }
  context.dispatch({ type: 'settings', settings: turned.patch });
  context.print(`${meta.key} = ${turned.word}`);
  return OK;
}

/** Print every setting, then the placements chosen per kind. */
function listAll(context: CommandContext): CommandOutcome {
  for (const meta of SETTING_KEYS) {
    context.print(listed(context, meta));
  }
  listKindPlacements(context);
  return OK;
}

/** Do what one argument text asks: list every setting, show one, or turn one. */
function handle(args: string, context: CommandContext): CommandOutcome {
  const [key = '', value, extra] = args.trim().split(/\s+/u);
  if (key === '') {
    return listAll(context);
  }
  const meta = SETTING_KEYS.find((entry) => entry.key === key);
  if (meta === undefined) {
    return fail(t('commands.defs.set.no_setting', { key }));
  }
  if (value === undefined) {
    context.print(listed(context, meta));
    return OK;
  }
  if (extra !== undefined) {
    return fail(t('commands.defs.set.usage_error', { usage: usage() }));
  }
  return setOne(context, meta, value);
}

/** The `/set` (alias `/settings`) definition. */
export const command: CommandDefinition = {
  name: 'set',
  aliases: ['settings'],
  get usage(): string {
    return usage();
  },
  get summary(): string {
    return t('commands.defs.set.summary');
  },
  run: syncRun((args, context) => setPerKind(args, context) ?? handle(args, context)),
};
