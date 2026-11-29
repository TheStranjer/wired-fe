/**
 * The seven emoji of a verification (WFE-399), large, each with its name under
 * it. They are a list named for what it holds; a row's glyph is hidden from
 * assistive technology and the row is read by the translated name, which is
 * what two people compare over the phone.
 */

import type { JSX } from 'react';

import { emojiName } from './emojiName';
import styles from './VerificationWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { VerificationSession } from '../../matrix/crypto/verification';

/** The emoji of a session that has them. */
type Emoji = NonNullable<VerificationSession['emoji']>;

/** The emoji with a key each: the same emoji can come twice, so a key counts its earlier twins. */
function keyed(emoji: Emoji): readonly { readonly key: string; readonly item: Emoji[number] }[] {
  return emoji.map((item, index) => {
    const twins = emoji.slice(0, index).filter((other) => other.symbol === item.symbol).length;
    return { key: `${item.symbol}${String(twins)}`, item };
  });
}

/** The emoji of {@link emoji} as a list, in the order the machine gave them. */
export function EmojiList(props: { readonly emoji: Emoji }): JSX.Element {
  const t = useT();
  return (
    <ul aria-label={t('features.verification.emoji_label')} className={styles['emoji']}>
      {keyed(props.emoji).map(({ key, item }) => (
        <li key={key} className={styles['symbol']}>
          <span aria-hidden="true" className={styles['glyph']}>
            {item.symbol}
          </span>
          <span>{emojiName(t, item.description)}</span>
        </li>
      ))}
    </ul>
  );
}
