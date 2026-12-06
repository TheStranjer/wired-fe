/**
 * What each word of an enum knob of `/set` means (WFE-483): one {@link ValueDoc}
 * per value, in a record typed by the value union so a word added to a knob
 * cannot go undescribed. Each is a getter over a catalog key (decision 19), so
 * the text follows the language in use; `/set` completion lists them as the
 * description (and tooltip) of the word.
 */

import type { Placement } from './placement';
import type { BodyFont, Density, Theme } from './settings';
import type { Visibility } from '../api/schemas/status';
import type { MessageKey } from '../i18n/messages';
import { t } from '../i18n/translate';
import type { ClockFormat, TimestampStyle } from '../lib/time';

/** One line saying what a value does, and a longer text for a tooltip where one helps. */
export type ValueDoc = {
  readonly description: string;
  readonly detail?: string;
};

/** The doc whose text is the catalog message {@link description}, and {@link detail} when given. */
function doc(description: MessageKey, detail?: MessageKey): ValueDoc {
  if (detail === undefined) {
    return {
      get description(): string {
        return t(description);
      },
    };
  }
  return {
    get description(): string {
      return t(description);
    },
    get detail(): string {
      return t(detail);
    },
  };
}

/** Where a window opens (`openIn`, `replyIn` and the per-kind `openIn.<kind>`). */
export const PLACEMENT_DOCS: Readonly<Record<Placement, ValueDoc>> = {
  here: doc(
    'state.setting_values.placement.here.description',
    'state.setting_values.placement.here.detail',
  ),
  vsplit: doc(
    'state.setting_values.placement.vsplit.description',
    'state.setting_values.placement.vsplit.detail',
  ),
  split: doc(
    'state.setting_values.placement.split.description',
    'state.setting_values.placement.split.detail',
  ),
  float: doc(
    'state.setting_values.placement.float.description',
    'state.setting_values.placement.float.detail',
  ),
  hidden: doc(
    'state.setting_values.placement.hidden.description',
    'state.setting_values.placement.hidden.detail',
  ),
};

/** The themes of `theme`. */
export const THEME_DOCS: Readonly<Record<Theme, ValueDoc>> = {
  wired: doc('state.setting_values.theme.wired.description'),
  lain: doc('state.setting_values.theme.lain.description'),
  bnet: doc('state.setting_values.theme.bnet.description'),
};

/** The ways of `density`. */
export const DENSITY_DOCS: Readonly<Record<Density, ValueDoc>> = {
  cards: doc('state.setting_values.density.cards.description'),
  lines: doc('state.setting_values.density.lines.description'),
};

/** The faces of `bodyFont`. */
export const BODY_FONT_DOCS: Readonly<Record<BodyFont, ValueDoc>> = {
  mono: doc('state.setting_values.body_font.mono.description'),
  prose: doc('state.setting_values.body_font.prose.description'),
};

/** The formats of `clockFormat`. */
export const CLOCK_FORMAT_DOCS: Readonly<Record<ClockFormat, ValueDoc>> = {
  '24h': doc('state.setting_values.clock_format.h24.description'),
  '12h': doc('state.setting_values.clock_format.h12.description'),
};

/** The styles of `timestamps`. */
export const TIMESTAMP_DOCS: Readonly<Record<TimestampStyle, ValueDoc>> = {
  age: doc('state.setting_values.timestamps.age.description'),
  clock: doc('state.setting_values.timestamps.clock.description'),
};

/** The audiences of `defaultVisibility`. */
export const VISIBILITY_DOCS: Readonly<Record<Visibility, ValueDoc>> = {
  public: doc(
    'state.setting_values.visibility.public.description',
    'state.setting_values.visibility.public.detail',
  ),
  unlisted: doc(
    'state.setting_values.visibility.unlisted.description',
    'state.setting_values.visibility.unlisted.detail',
  ),
  private: doc(
    'state.setting_values.visibility.private.description',
    'state.setting_values.visibility.private.detail',
  ),
  direct: doc(
    'state.setting_values.visibility.direct.description',
    'state.setting_values.visibility.direct.detail',
  ),
  local: doc(
    'state.setting_values.visibility.local.description',
    'state.setting_values.visibility.local.detail',
  ),
};
