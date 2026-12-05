/**
 * The whois block's (./WhoisBlock) lines that are one button each, sharing its
 * stylesheet: the one that opens an account's listens and the one that edits
 * the viewer's own profile. Purely presentational.
 */
import type { JSX } from 'react';

import styles from './WhoisBlock.module.css';
import { WhoisLine } from './WhoisLine';
import { useT } from '../i18n/I18nProvider';
import type { ClickModifiers } from '../lib/clickModifiers';

/** The line with the button that opens the account's listens. */
export function ListensLine(props: {
  readonly handle: string;
  readonly onShow: () => void;
}): JSX.Element {
  const t = useT();
  return (
    <WhoisLine indent>
      <button
        aria-label={t('ui.whois_block.show_listens', { handle: props.handle })}
        className={styles['count']}
        onClick={() => {
          props.onShow();
        }}
        type="button"
      >
        {t('ui.whois_block.listens')}
      </button>
    </WhoisLine>
  );
}

/** The button of the viewer's own profile that opens its editor. */
export function EditLine(props: { readonly onEdit: (click: ClickModifiers) => void }): JSX.Element {
  const t = useT();
  return (
    <WhoisLine indent>
      <button
        className={styles['edit']}
        onClick={(event) => {
          props.onEdit(event);
        }}
        type="button"
      >
        {t('ui.whois_block.edit_profile')}
      </button>
    </WhoisLine>
  );
}
