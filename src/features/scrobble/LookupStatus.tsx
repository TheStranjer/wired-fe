/**
 * What the scrobble form says under its link about the lookup (decision 23),
 * in a polite live region that is there before it has anything to say.
 */

import type { JSX, ReactNode } from 'react';

import styles from './Scrobble.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { LookupState } from '../../state/scrobbleLookup';
import { Glyph } from '../../ui/Glyph';

/** The words for where {@link lookup} stands. */
function Words({ lookup }: { readonly lookup: LookupState }): ReactNode {
  const t = useT();
  switch (lookup.kind) {
    case 'idle':
      return null;
    case 'running':
      return (
        <>
          <Glyph name="hourglass" /> {t('features.scrobble.looking_up')}
        </>
      );
    case 'filled':
      return t('features.scrobble.lookup_filled', { source: lookup.source });
    case 'notHandled':
      return t('features.scrobble.lookup_not_handled');
    case 'failed':
      return t('features.scrobble.lookup_failed', { reason: lookup.reason });
  }
}

/** The live region of the lookup. */
export function LookupStatus({ lookup }: { readonly lookup: LookupState }): JSX.Element {
  return (
    <p aria-live="polite" className={styles['status']}>
      <Words lookup={lookup} />
    </p>
  );
}
