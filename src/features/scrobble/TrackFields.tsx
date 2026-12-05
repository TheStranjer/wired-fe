/**
 * The scrobble form's text fields, each with its own check: an inline error
 * for a bad link or length, and the title's counter once it grows long.
 */

import type { JSX, KeyboardEvent } from 'react';

import styles from './Scrobble.module.css';
import { TrackField } from './TrackField';
import { useT } from '../../i18n/I18nProvider';
import { isValidLength } from '../../lib/trackLength';
import { TITLE_COUNTED_FROM, TITLE_MAX, isValidLink, titleLength } from '../../state/scrobbleDraft';
import type { ScrobbleForm, TrackText } from '../../state/scrobbleForm';

/** An example length, the same in every language. */
const LENGTH_EXAMPLE = '3:45';

/** What the fields show and report. */
type TrackFieldsProps = {
  readonly form: ScrobbleForm;
  readonly edit: (patch: Partial<ScrobbleForm>) => void;
  readonly onKeyDown: (event: KeyboardEvent) => void;
};

/** The link, title, artist, album and length inputs. */
export function TrackFields({ form, edit, onKeyDown }: TrackFieldsProps): JSX.Element {
  const t = useT();
  const used = titleLength(form.title);
  const bound = (name: keyof TrackText) => ({
    value: form[name],
    onChange: (value: string): void => {
      edit({ [name]: value });
    },
    onKeyDown,
  });
  return (
    <>
      {/* The row leaves room for a button beside the link. */}
      <div className={styles['linkRow']}>
        <TrackField
          {...bound('link')}
          error={isValidLink(form.link) ? null : t('features.scrobble.link_error')}
          label={t('features.scrobble.link')}
          type="url"
        />
      </div>
      <TrackField
        {...bound('title')}
        count={used > TITLE_COUNTED_FROM ? { used, limit: TITLE_MAX } : null}
        label={t('features.scrobble.title')}
      />
      <TrackField {...bound('artist')} label={t('features.scrobble.artist')} />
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
