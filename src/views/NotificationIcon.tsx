/**
 * The mark that leads a notification card's header (./NotificationCard): the
 * kind's pixel glyph (decision 20), a reaction's own emoji, or `*`. Decoration
 * only; the sentence beside it carries the meaning.
 */
import type { JSX } from 'react';

import styles from './NotificationCard.module.css';
import { ICONS } from './notificationCardWords';
import type { NotificationKind } from '../api/schemas/notification';
import { Glyph } from '../ui/Glyph';

/** The kinds that mark an act of favour, drawn like a pressed toggle. */
const PRESSED: ReadonlySet<NotificationKind> = new Set(['favourite', 'reblog']);

/** The icon of a notification of `kind`, or its `emoji` when it has one. */
export function NotificationIcon(props: {
  readonly kind: NotificationKind;
  readonly emoji: string | null;
}): JSX.Element {
  const { kind, emoji } = props;
  const icon = emoji === null ? ICONS[kind] : { text: emoji };
  if ('text' in icon) {
    return (
      <span aria-hidden="true" className={styles['mark']}>
        {icon.text}
      </span>
    );
  }
  return (
    <span className={styles[PRESSED.has(kind) ? 'pressed' : 'glyph']}>
      <Glyph name={icon.glyph} />
    </span>
  );
}
