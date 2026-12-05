/**
 * The composer's audience picker (the scrobble form's too, without `local`):
 * who may see the post, one of the audiences the instance serves, `local` last
 * when it is one. A card window's composer draws it as a menu button of pixel
 * glyphs (decision 20), lit while the audience is not the reader's default; an
 * IRC-line window and the scrobble form keep a select. An edit cannot change
 * the audience of the post it rewrites (WFE-268: Mastodon refuses it), so there
 * the picker is disabled and offers just the post's own.
 */

import type { ChangeEvent, JSX, KeyboardEvent } from 'react';

import styles from './Composer.module.css';
import controls from './ComposerControls.module.css';
import type { Visibility } from '../api/schemas/status';
import { useT } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/messages';
import type { ComposerFields } from '../state/draft';
import type { GlyphName } from '../ui/glyphs';
import { MenuButton } from '../ui/MenuButton';

/** The audiences offered, in order; `local` last, when served. */
const BASE_VISIBILITIES: readonly Visibility[] = ['public', 'unlisted', 'private', 'direct'];

/** The displayed label of each audience; the value sent to the server stays the protocol word. */
const LABELS: Record<Visibility, MessageKey> = {
  public: 'views.visibility.public',
  unlisted: 'views.visibility.unlisted',
  private: 'views.visibility.private',
  direct: 'views.visibility.direct',
  local: 'views.visibility.local',
};

/** The words the menu button's name gives the current audience. */
const CURRENT: Record<Visibility, MessageKey> = {
  public: 'views.visibility.public',
  unlisted: 'ui.post_meta.audience_unlisted',
  private: 'ui.post_meta.audience_private',
  direct: 'ui.post_meta.audience_direct',
  local: 'ui.post_meta.audience_local',
};

/** Each audience's glyph; `local` has no pixel one and keeps its text glyph. */
const ICONS: Record<Visibility, { readonly glyph?: string; readonly glyphName?: GlyphName }> = {
  public: { glyphName: 'visibilityPublic' },
  unlisted: { glyphName: 'visibilityUnlisted' },
  private: { glyphName: 'visibilityPrivate' },
  direct: { glyphName: 'visibilityDirect' },
  local: { glyph: '◌' },
};

/** The visibility choices for one instance. */
function choices(allowLocal: boolean): readonly Visibility[] {
  return allowLocal ? [...BASE_VISIBILITIES, 'local'] : BASE_VISIBILITIES;
}

/** What the picker shows and the callback it drives. */
type VisibilitySelectProps = {
  readonly fields: Pick<ComposerFields, 'visibility' | 'editing'>;
  /** Whether the instance serves local-only posts (decision 5). */
  readonly allowLocal: boolean;
  readonly onChange: (patch: Pick<ComposerFields, 'visibility'>) => void;
  /** A select, not a menu of glyphs: an IRC-line window and the scrobble form. */
  readonly lines?: boolean;
  /** The reader's default audience; the menu button is lit on any other. */
  readonly defaultVisibility?: Visibility;
  /** A key pressed on the select, for a form that sends by chord. */
  readonly onKeyDown?: (event: KeyboardEvent) => void;
};

/** The picker as either window draws it: what it offers and how a value is chosen. */
type PickerProps = VisibilitySelectProps & {
  readonly offered: readonly Visibility[];
  readonly locked: boolean;
  readonly choose: (value: string) => void;
};

/** The picker as a select. */
function AudienceSelect(props: PickerProps): JSX.Element {
  const t = useT();
  return (
    <select
      aria-label={t('views.visibility.label')}
      className={styles['select']}
      disabled={props.locked}
      onChange={(event: ChangeEvent<HTMLSelectElement>) => {
        props.choose(event.target.value);
      }}
      onKeyDown={props.onKeyDown}
      value={props.fields.visibility}
    >
      {props.offered.map((name) => (
        <option key={name} value={name}>
          {t(LABELS[name])}
        </option>
      ))}
    </select>
  );
}

/** The menu button of a card window, named by the current audience. */
function AudienceMenu(props: PickerProps): JSX.Element {
  const t = useT();
  const { visibility } = props.fields;
  const name = t('views.visibility.current', { audience: t(CURRENT[visibility]) });
  const usual = visibility === (props.defaultVisibility ?? 'public');
  return (
    <MenuButton
      buttonClassName={controls[usual ? 'audience' : 'audienceChanged']}
      disabled={props.locked}
      glyph={ICONS[visibility].glyph}
      glyphName={ICONS[visibility].glyphName}
      items={props.offered.map((id) => ({ id, label: t(LABELS[id]), ...ICONS[id] }))}
      label={name}
      onSelect={props.choose}
      title={name}
    />
  );
}

/** Who may see the post; a value it cannot name changes nothing. */
export function VisibilitySelect(props: VisibilitySelectProps): JSX.Element {
  const locked = props.fields.editing !== undefined;
  const offered = locked ? [props.fields.visibility] : choices(props.allowLocal);
  const choose = (value: string): void => {
    const chosen = choices(props.allowLocal).find((name) => name === value);
    if (chosen !== undefined) {
      props.onChange({ visibility: chosen });
    }
  };
  const Picker = props.lines === true ? AudienceSelect : AudienceMenu;
  return <Picker {...props} choose={choose} locked={locked} offered={offered} />;
}
