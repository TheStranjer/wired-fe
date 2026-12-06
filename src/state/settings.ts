/**
 * The settings a reader chooses for themselves (AGENTS.md "Layout": src/state
 * holds the pure app state): plain data with one default record, the valibot
 * schema that reads them back from storage (every field optional, every
 * default filled in). The per-knob metadata `/set` lists and checks itself
 * against is in ./settingKeys. The key overrides (WFE-130), the saved feeds (WFE-195), the first-run
 * `stream` flag (WFE-243), the per-kind placements `openInByKind` (decision
 * 13, `/set openIn.<kind>`), the posting account `postAs` (WFE-281, `/postas`)
 * and the UI `language` (WFE-310, `/lang`) are stored and defaulted like the
 * rest but absent from the `/set` knobs. `openIn` is where new windows open;
 * `replyIn` is where a reply composer opens (WFE-244).
 */

import * as v from 'valibot';

import type { Feeds } from './feeds';
import { FeedsSchema } from './feedSchema';
import { KeyOverrideSchema } from './keyOverrideSchema';
import { DEFAULT_LISTEN_MAX_AGE, type ListenMaxAge, ListenMaxAgeSchema } from './listenAge';
import { type KindPlacements, PLACEMENTS, type Placement, kindPlacements } from './placement';
import type { Visibility } from '../api/schemas/status';
import { knownLanguage } from '../i18n/parseLanguage';
import type { Locale } from '../i18n/supportedLocales';
import type { KeyOverride } from '../lib/keyOverride';
import type { ClockFormat, TimestampStyle } from '../lib/time';

/** The three themes src/theme/tokens.css paints (`/theme`, WFE-131). */
export type Theme = 'wired' | 'lain' | 'bnet';

/** How a window renders posts: as cards, or as IRC lines (decision 15). */
export type Density = 'cards' | 'lines';

/** The face content people read is set in; the chrome is always monospace (decision 16). */
export type BodyFont = 'mono' | 'prose';

/** What the reader can change, one value per knob. */
export type Settings = {
  /** Whether posts show the author's avatar (decision 15). */
  readonly avatars: boolean;
  /** Whether post bodies and bios are monospace or proportional in cards (decision 16). */
  readonly bodyFont: BodyFont;
  /** How every timestamp in the scrollback is rendered (src/lib/time). */
  readonly clockFormat: ClockFormat;
  /** The audience a post gets when the command naming it says nothing else. */
  readonly defaultVisibility: Visibility;
  /** Whether posts render as cards or as IRC lines (decision 15). */
  readonly density: Density;
  /** Whether the CRT/glitch effects are on at all; they never flash. */
  readonly effects: boolean;
  /** Whether media behind a content warning is shown without asking. */
  readonly expandMedia: boolean;
  /** The reader's saved feeds (WFE-195, decision 14); stored and synced, not listed by `/set`. */
  readonly feeds: Feeds;
  /** Whether attachments render inline, or as `[IMG …]` placeholder lines. */
  readonly images: boolean;
  /** The reader's own key bindings over the defaults (WFE-130, `/bind`). */
  readonly keyOverrides: readonly KeyOverride[];
  /** The language of WiredFE's own text (WFE-310, `/lang`, decision 19); null follows the instance and the browser. */
  readonly language: Locale | null;
  /** The oldest listen a card still shows (decision 23). */
  readonly listenMaxAge: ListenMaxAge;
  /** Whether listen lines name the app a track was played in (decision 23). */
  readonly listenSources: boolean;
  /** Whether cards show their author's latest listen (decision 23). */
  readonly listens: boolean;
  /** Where a newly opened window goes unless its kind or `--in` says otherwise (decision 13). */
  readonly openIn: Placement;
  /** Where windows of a kind go, over {@link openIn}; stored and shown by `/set openIn.<kind>`. */
  readonly openInByKind: KindPlacements;
  /** The key of the account plain text posts as when its window and feed name none (WFE-281); null when unset. */
  readonly postAs: string | null;
  /** Where the composer a reply opens goes unless `--in` or `openIn.composer` says otherwise (WFE-244). */
  readonly replyIn: Placement;
  /** Whether a reply writes handles into its text, not a recipient list (WFE-477). */
  readonly replyMentionsInBody: boolean;
  /** Whether the first-run `stream` feed has been made (WFE-243); once true it is never made again. */
  readonly streamMade: boolean;
  /** Which theme paints the shell (src/theme/tokens.css, `/theme`). */
  readonly theme: Theme;
  /** Whether cards show a post's age or its clock time; lines always show the clock (decision 15). */
  readonly timestamps: TimestampStyle;
};

/** A session that has changed nothing. */
export const DEFAULT_SETTINGS: Settings = {
  avatars: true,
  bodyFont: 'mono',
  clockFormat: '24h',
  defaultVisibility: 'public',
  density: 'cards',
  effects: false,
  expandMedia: false,
  feeds: [],
  images: true,
  keyOverrides: [],
  language: null,
  listenMaxAge: DEFAULT_LISTEN_MAX_AGE,
  listenSources: true,
  listens: true,
  openIn: 'here',
  openInByKind: {},
  postAs: null,
  replyIn: 'float',
  replyMentionsInBody: false,
  streamMade: false,
  theme: 'wired',
  timestamps: 'age',
};

/** The two ways the scrollback prints a moment (src/lib/time). */
export const CLOCK_FORMATS = ['24h', '12h'] as const satisfies readonly ClockFormat[];

/** The five audiences a post can aim at (src/api/schemas/status). */
export const VISIBILITIES = [
  'public',
  'unlisted',
  'private',
  'direct',
  'local',
] as const satisfies readonly Visibility[];

/** The themes a reader can choose, the default first (src/theme/tokens.css). */
export const THEMES = ['wired', 'lain', 'bnet'] as const satisfies readonly Theme[];

/** The ways a window can render posts, the default first (decision 15). */
export const DENSITIES = ['cards', 'lines'] as const satisfies readonly Density[];

/** What cards can show for a post's moment, the default first (decision 15). */
export const TIMESTAMP_STYLES = ['age', 'clock'] as const satisfies readonly TimestampStyle[];

/** The faces content can be set in, the default first (decision 16). */
export const BODY_FONTS = ['mono', 'prose'] as const satisfies readonly BodyFont[];

/** Stored settings: every field optional on input, every default filled on read. */
export const SettingsSchema: v.GenericSchema<unknown, Settings> = v.object({
  avatars: v.optional(v.boolean(), DEFAULT_SETTINGS.avatars),
  bodyFont: v.optional(v.picklist(BODY_FONTS), DEFAULT_SETTINGS.bodyFont),
  clockFormat: v.optional(v.picklist(CLOCK_FORMATS), DEFAULT_SETTINGS.clockFormat),
  defaultVisibility: v.optional(v.picklist(VISIBILITIES), DEFAULT_SETTINGS.defaultVisibility),
  density: v.optional(v.picklist(DENSITIES), DEFAULT_SETTINGS.density),
  effects: v.optional(v.boolean(), DEFAULT_SETTINGS.effects),
  expandMedia: v.optional(v.boolean(), DEFAULT_SETTINGS.expandMedia),
  feeds: v.optional(FeedsSchema, DEFAULT_SETTINGS.feeds),
  images: v.optional(v.boolean(), DEFAULT_SETTINGS.images),
  keyOverrides: v.optional(v.array(KeyOverrideSchema), DEFAULT_SETTINGS.keyOverrides),
  language: v.pipe(v.optional(v.nullable(v.string()), null), v.transform(knownLanguage)),
  listenMaxAge: v.optional(ListenMaxAgeSchema, DEFAULT_LISTEN_MAX_AGE),
  listenSources: v.optional(v.boolean(), DEFAULT_SETTINGS.listenSources),
  listens: v.optional(v.boolean(), DEFAULT_SETTINGS.listens),
  openIn: v.optional(v.picklist(PLACEMENTS), DEFAULT_SETTINGS.openIn),
  openInByKind: v.pipe(
    v.optional(v.record(v.string(), v.picklist(PLACEMENTS)), {}),
    v.transform(kindPlacements),
  ),
  postAs: v.optional(v.nullable(v.string()), DEFAULT_SETTINGS.postAs),
  replyIn: v.optional(v.picklist(PLACEMENTS), DEFAULT_SETTINGS.replyIn),
  replyMentionsInBody: v.optional(v.boolean(), DEFAULT_SETTINGS.replyMentionsInBody),
  streamMade: v.optional(v.boolean(), DEFAULT_SETTINGS.streamMade),
  theme: v.optional(v.picklist(THEMES), DEFAULT_SETTINGS.theme),
  timestamps: v.optional(v.picklist(TIMESTAMP_STYLES), DEFAULT_SETTINGS.timestamps),
});
