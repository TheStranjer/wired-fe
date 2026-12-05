/**
 * The scrobble form's text fields, each with its own check: an inline error
 * for a bad link or length, the title's counter once it grows long, and a note
 * under an artist a lookup only guessed or could not give.
 */

import type { JSX, KeyboardEvent } from 'react';

import { LinkRow } from './LinkRow';
import { TrackField } from './TrackField';
import { useT } from '../../i18n/I18nProvider';
import { isValidLength } from '../../lib/trackLength';
import { TITLE_COUNTED_FROM, TITLE_MAX, isValidLink, titleLength } from '../../state/scrobbleDraft';
import type { ScrobbleForm, TrackText } from '../../state/scrobbleForm';
import { IDLE, typedPatch } from '../../state/scrobbleLookup';

/** An example length, the same in every language. */
const LENGTH_EXAMPLE = '3:45';

/** What the fields show and report. */
type TrackFieldsProps = {
  readonly form: ScrobbleForm;
  readonly edit: (patch: Partial<ScrobbleForm>) => void;
  readonly onKeyDown: (event: KeyboardEvent) => void;
  readonly lookUp: () => void;
};

/** What the last lookup leaves to be said under Artist; null when nothing. */
function artistHint(form: ScrobbleForm, t: ReturnType<typeof useT>): string | null {
  if (form.lookup?.kind !== 'filled') {
    return null;
  }
  if (form.lookup.artistGuessed) {
    return t('features.scrobble.artist_guessed');
  }
  const missing = form.lookup.source === 'spotify' && form.artist.trim() === '';
  return missing ? t('features.scrobble.artist_missing_spotify') : null;
}

/** The link, title, artist, album and length inputs. */
export function TrackFields(props: TrackFieldsProps): JSX.Element {
  const { form, edit, onKeyDown } = props;
  const t = useT();
  const used = titleLength(form.title);
  const bound = (name: keyof TrackText) => ({
    value: form[name],
    onChange: (value: string): void => {
      edit(typedPatch(form, name, value));
    },
    onKeyDown,
  });
  return (
    <>
      <LinkRow
        {...bound('link')}
        error={isValidLink(form.link) ? null : t('features.scrobble.link_error')}
        label={t('features.scrobble.link')}
        lookUp={props.lookUp}
        lookup={form.lookup ?? IDLE}
        type="url"
      />
      <TrackField
        {...bound('title')}
        count={used > TITLE_COUNTED_FROM ? { used, limit: TITLE_MAX } : null}
        label={t('features.scrobble.title')}
      />
      <TrackField
        {...bound('artist')}
        hint={artistHint(form, t)}
        label={t('features.scrobble.artist')}
      />
      <TrackField {...bound('album')} label={t('features.scrobble.album')} />
      <TrackField
        {...bound('length')}
        error={isValidLength(form.length) ? null : t('features.scrobble.length_error')}
        label={t('features.scrobble.length')}
        placeholder={LENGTH_EXAMPLE}
      />
    </>
  );
}
