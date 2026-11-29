/**
 * The line under a room's log that says who is typing (WFE-376): muted text in
 * a polite live region, so a screen reader announces it without cutting in. The
 * region is always there, empty when nobody types, so a change is announced.
 */

import type { JSX } from 'react';

import { typingText } from './roomTyping';
import styles from './RoomWindow.module.css';
import { useT } from '../../i18n/I18nProvider';

/** The typing line for the people named in {@link names}. */
export function TypingLine(props: { readonly names: readonly string[] }): JSX.Element {
  const t = useT();
  return (
    <div className={styles['typing']} aria-live="polite" role="status">
      {typingText(t, props.names)}
    </div>
  );
}
