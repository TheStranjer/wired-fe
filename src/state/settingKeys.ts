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
import { literals } from '../i18n/messages';
import { t } from '../i18n/translate';

/** The knobs `/set` lists and turns: every setting except the hidden key overrides. */
type ListedSettingKey = Exclude<
  keyof Settings,
  'keyOverrides' | 'feeds' | 'language' | 'openInByKind' | 'postAs' | 'streamMade'
>;

/** One knob the reader can set, as the `/set` command lists and checks it. */
export type SettingKey = {
  /** Which field of {@link Settings} it turns — a listed one; the key overrides are not a knob. */
  readonly key: ListedSettingKey;
  /** Whether the knob takes one of {@link values}, an on/off word or an age such as `2d`. */
  readonly kind: 'enum' | 'boolean' | 'age';
  /** The words an enum knob takes; absent for the others. */
  readonly values?: readonly string[];
  /** One line saying what the knob does, printed beside its value. */
  readonly description: string;
};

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
    get description(): string {
      return t('state.setting_body_font');
    },
  },
  {
    key: 'clockFormat',
    kind: 'enum',
    values: CLOCK_FORMATS,
    get description(): string {
      return t('state.setting_clock_format');
    },
  },
  {
    key: 'defaultVisibility',
    kind: 'enum',
    values: VISIBILITIES,
    get description(): string {
      return t('state.setting_default_visibility');
    },
  },
  {
    key: 'density',
    kind: 'enum',
    values: DENSITIES,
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
    get description(): string {
      return t('state.setting_open_in', literals(...PLACEMENTS));
    },
  },
  {
    key: 'replyIn',
    kind: 'enum',
    values: PLACEMENTS,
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
    get description(): string {
      return t('state.setting_theme');
    },
  },
  {
    key: 'timestamps',
    kind: 'enum',
    values: TIMESTAMP_STYLES,
    get description(): string {
      return t('state.setting_timestamps', literals(...TIMESTAMP_STYLES));
    },
  },
];
