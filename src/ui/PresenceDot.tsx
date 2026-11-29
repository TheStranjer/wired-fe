/**
 * A Matrix presence dot (WFE-378), shown beside a nick in a member list and in
 * the header of a direct-message room. It says its state by shape as well as
 * colour (decision 16): a filled dot for online, a half-filled one for away, an
 * empty ring for offline. Its text alternative is the word, for screen readers.
 * Purely presentational.
 */
import type { JSX } from 'react';

import styles from './PresenceDot.module.css';
import { useT } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/messages';

/** The presence states a dot can show; `unavailable` is what Matrix calls away. */
type DotPresence = 'online' | 'unavailable' | 'offline';

/** The shape and the word of each state. */
const LOOKS: Readonly<Record<DotPresence, { glyph: string; word: MessageKey }>> = {
  online: { glyph: '●', word: 'ui.presence_dot.online' },
  unavailable: { glyph: '◐', word: 'ui.presence_dot.away' },
  offline: { glyph: '○', word: 'ui.presence_dot.offline' },
};

/** Props of {@link PresenceDot}. */
export type PresenceDotProps = {
  /** The state to show. */
  readonly presence: DotPresence;
};

/** The dot of {@link PresenceDotProps.presence}, named "online", "away" or "offline". */
export function PresenceDot(props: PresenceDotProps): JSX.Element {
  const t = useT();
  const { glyph, word } = LOOKS[props.presence];
  return (
    <span
      aria-label={t(word)}
      className={[styles['dot'], styles[props.presence]].join(' ')}
      role="img"
    >
      {glyph}
    </span>
  );
}
