/**
 * The metadata of the knobs `/set` lists and turns (src/commands/defs/set): one
 * {@link SettingKey} per listed setting, with its kind, its words and a line of
 * description. The hidden settings (key overrides, feeds, the language, per-kind
 * placements, the first-run flag, the posting account) are not here. The
 * descriptions are getters (decision 19), so they follow the language in use.
 */

import { PLACEMENTS } from './placement';
import {
  BODY_FONTS,
  CLOCK_FORMATS,
  DENSITIES,
  type Settings,
  THEMES,
  TIMESTAMP_STYLES,
  VISIBILITIES,
} from './settings';
import {
  BODY_FONT_DOCS,
  CLOCK_FORMAT_DOCS,
  DENSITY_DOCS,
  PLACEMENT_DOCS,
  THEME_DOCS,
  TIMESTAMP_DOCS,
  VISIBILITY_DOCS,
  type ValueDoc,
} from './settingValueDocs';
import { literals } from '../i18n/messages';
import { t } from '../i18n/translate';

/** The knobs `/set` lists and turns: every setting except the hidden key overrides. */
type ListedSettingKey = Exclude<
  keyof Settings,
  'keyOverrides' | 'feeds' | 'language' | 'openInByKind' | 'postAs' | 'streamMade'
>;

/** What every knob has: the field it turns and its line of description. */
type SettingBase = {
  /** Which field of {@link Settings} it turns — a listed one; the key overrides are not a knob. */
  readonly key: ListedSettingKey;
  /** One line saying what the knob does, printed beside its value. */
  readonly description: string;
};

/**
 * One knob the reader can set, as the `/set` command lists and checks it: an
 * enum takes one of its `values`, each described in
 * `valueDocs` (WFE-483, so a word cannot be added undescribed); a boolean
 * takes an on/off word and an age a value such as `2d`.
 */
export type SettingKey = SettingBase &
  (
    | {
        readonly kind: 'enum';
        readonly values: readonly string[];
        readonly valueDocs: Readonly<Record<string, ValueDoc>>;
      }
    | {
        readonly kind: 'boolean' | 'age';
        readonly values?: undefined;
        readonly valueDocs?: undefined;
      }
  );

/** A knob that takes one of a few words. */
export type EnumSettingKey = Extract<SettingKey, { readonly kind: 'enum' }>;

/** Every setting, in the order `/set` prints them. */
export const SETTING_KEYS: readonly SettingKey[] = [
  {
    key: 'avatars',
    kind: 'boolean',
    get description(): string {
      return t('state.setting_avatars');
    },
  },
  {
    key: 'bodyFont',
    kind: 'enum',
    values: BODY_FONTS,
    valueDocs: BODY_FONT_DOCS,
    get description(): string {
      return t('state.setting_body_font');
    },
  },
  {
    key: 'clockFormat',
    kind: 'enum',
    values: CLOCK_FORMATS,
    valueDocs: CLOCK_FORMAT_DOCS,
    get description(): string {
      return t('state.setting_clock_format');
    },
  },
  {
    key: 'defaultVisibility',
    kind: 'enum',
    values: VISIBILITIES,
    valueDocs: VISIBILITY_DOCS,
    get description(): string {
      return t('state.setting_default_visibility');
    },
  },
  {
    key: 'density',
    kind: 'enum',
    values: DENSITIES,
    valueDocs: DENSITY_DOCS,
    get description(): string {
      return t('state.setting_density');
    },
  },
  {
    key: 'effects',
    kind: 'boolean',
    get description(): string {
      return t('state.setting_effects');
    },
  },
  {
    key: 'expandMedia',
    kind: 'boolean',
    get description(): string {
      return t('state.setting_expand_media');
    },
  },
  {
    key: 'images',
    kind: 'boolean',
    get description(): string {
      return t('state.setting_images');
    },
  },
  {
    key: 'listenMaxAge',
    kind: 'age',
    get description(): string {
      return t('state.setting_listen_max_age');
    },
  },
  {
    key: 'listenSources',
    kind: 'boolean',
    get description(): string {
      return t('state.setting_listen_sources');
    },
  },
  {
    key: 'listens',
    kind: 'boolean',
    get description(): string {
      return t('state.setting_listens');
    },
  },
  {
    key: 'openIn',
    kind: 'enum',
    values: PLACEMENTS,
    valueDocs: PLACEMENT_DOCS,
    get description(): string {
      return t('state.setting_open_in', literals(...PLACEMENTS));
    },
  },
  {
    key: 'replyIn',
    kind: 'enum',
    values: PLACEMENTS,
    valueDocs: PLACEMENT_DOCS,
    get description(): string {
      return t('state.setting_reply_in', literals(...PLACEMENTS));
    },
  },
  {
    key: 'replyMentionsInBody',
    kind: 'boolean',
    get description(): string {
      return t('state.setting_reply_mentions_in_body');
    },
  },
  {
    key: 'theme',
    kind: 'enum',
    values: THEMES,
    valueDocs: THEME_DOCS,
    get description(): string {
      return t('state.setting_theme');
    },
  },
  {
    key: 'timestamps',
    kind: 'enum',
    values: TIMESTAMP_STYLES,
    valueDocs: TIMESTAMP_DOCS,
    get description(): string {
      return t('state.setting_timestamps', literals(...TIMESTAMP_STYLES));
    },
  },
];
