/**
 * How `/set` turns each knob (./defs/set): the patch a value makes and the word
 * that prints back, or nothing when the knob does not take the value.
 */
import { BOOLEAN_MEANINGS, shown } from './booleanWords';
import { parseListenMaxAge } from '../state/listenAge';
import { PLACEMENTS } from '../state/placement';
import type { SettingKey } from '../state/settingKeys';
import {
  BODY_FONTS,
  CLOCK_FORMATS,
  DENSITIES,
  type Settings,
  THEMES,
  TIMESTAMP_STYLES,
  VISIBILITIES,
} from '../state/settings';

/** One knob turned: the patch for the reducer and the word that prints. */
export type Turn = { readonly patch: Partial<Settings>; readonly word: string };

/** Whether {@link raw} is one of {@link values}, narrowed to their type. */
function isOneOf<T extends string>(values: readonly T[], raw: string): raw is T {
  const words: readonly string[] = values;
  return words.includes(raw);
}

/** The listed keys whose value is a switch. */
type BooleanKey =
  | 'avatars'
  | 'effects'
  | 'expandMedia'
  | 'images'
  | 'listenSources'
  | 'listens'
  | 'replyMentionsInBody';

/** The listed keys whose value is one of a few words. */
type EnumKey = Exclude<SettingKey['key'], BooleanKey | 'listenMaxAge'>;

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
    case 'listenSources':
      return { listenSources: value };
    case 'listens':
      return { listens: value };
    case 'replyMentionsInBody':
      return { replyMentionsInBody: value };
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
  const keys: readonly string[] = [
    'avatars',
    'effects',
    'expandMedia',
    'images',
    'listenSources',
    'listens',
    'replyMentionsInBody',
  ];
  return keys.includes(key);
}

/** Turn the max age of a listen: `30m`, `5h`, `2d`. */
function ageTurn(raw: string): Turn | null {
  const listenMaxAge = parseListenMaxAge(raw);
  return listenMaxAge === null ? null : { patch: { listenMaxAge }, word: raw };
}

/** Turn {@link meta} to {@link raw}: the patch and print word, or null to refuse. */
export function turnOf(meta: SettingKey, raw: string): Turn | null {
  const { key } = meta;
  if (key === 'listenMaxAge') {
    return ageTurn(raw);
  }
  if (isBooleanKey(key)) {
    return booleanTurn(key, raw);
  }
  return ENUM_TURNS[key](raw);
}
