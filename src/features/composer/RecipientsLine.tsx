/**
 * The "To: …" line under the answered post of a reply composer (WFE-478): a
 * button naming who the reply goes to — the first two addressed accts and a
 * count of the rest, "nobody but the thread" when none is addressed, or "(in
 * the text)" where the account's server can only address a reply through the
 * @mentions it holds. Activating it asks for the list of recipients; what that
 * means is the caller's (src/features/composer/ComposerRecipients).
 */

import type { JSX } from 'react';

import styles from './RecipientsLine.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { Recipients } from '../../state/recipients';
import { lineNames } from '../../state/recipientToggle';

/** What the line shows and the one thing it does. */
type RecipientsLineProps = {
  /** The reply's recipients; null while the text names them. */
  readonly recipients: Recipients | null;
  /** Whether the account's server takes no recipient list, so the text carries them. */
  readonly inText: boolean;
  /** The line was activated. */
  readonly onActivate: () => void;
};

/** The words of the line: the names, the count, or why there are none. */
function useLineText(props: Pick<RecipientsLineProps, 'recipients' | 'inText'>): string {
  const t = useT();
  if (props.inText || props.recipients === null) {
    return t('features.composer.recipients_text');
  }
  const { named, more } = lineNames(props.recipients);
  if (named.length === 0) {
    return t('features.composer.recipients_none');
  }
  const handles = named.map((acct) => `@${acct}`).join(' ');
  return more === 0
    ? t('features.composer.recipients_to', { handles })
    : t('features.composer.recipients_more', { handles, count: more });
}

/** The button that names the recipients of the reply and opens their list. */
export function RecipientsLine(props: RecipientsLineProps): JSX.Element {
  const text = useLineText(props);
  return (
    <button className={styles['line']} onClick={props.onActivate} type="button">
      {text}
    </button>
  );
}
