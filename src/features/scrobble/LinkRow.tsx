/**
 * The scrobble form's link: its field, the Look up button beside it (Enter in
 * the field does the same) and how the lookup went.
 */

import type { ComponentProps, JSX, KeyboardEvent } from 'react';

import { LookupStatus } from './LookupStatus';
import styles from './Scrobble.module.css';
import { TrackField } from './TrackField';
import { useT } from '../../i18n/I18nProvider';
import type { LookupState } from '../../state/scrobbleLookup';

/** The link field's own props, the lookup and where it stands. */
type LinkRowProps = ComponentProps<typeof TrackField> & {
  readonly lookup: LookupState;
  readonly lookUp: () => void;
};

/** The link field, its button and the lookup's state. */
export function LinkRow({ lookup, lookUp, ...field }: LinkRowProps): JSX.Element {
  const t = useT();
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Enter' && !event.ctrlKey) {
      event.preventDefault();
      lookUp();
      return;
    }
    field.onKeyDown(event);
  };
  return (
    <div>
      <div className={styles['linkRow']}>
        <TrackField {...field} onKeyDown={onKeyDown} />
        <button
          className={styles['lookUp']}
          disabled={lookup.kind === 'running'}
          onClick={lookUp}
          type="button"
        >
          {t('features.scrobble.look_up')}
        </button>
      </div>
      <LookupStatus lookup={lookup} />
    </div>
  );
}
