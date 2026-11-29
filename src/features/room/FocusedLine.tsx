/**
 * The line a hash route pointed a room window at (WFE-375): the event of
 * `#/!room:server/$event`, marked as the current location and scrolled to the
 * middle of the log when it appears. The highlight is a thin accent outline.
 */

import { useEffect, useRef } from 'react';
import type { JSX, ReactNode } from 'react';

import styles from './RoomWindow.module.css';

/** {@link children} (one line of the log) marked and scrolled into view. */
export function FocusedLine(props: { readonly children: ReactNode }): JSX.Element {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <div aria-current="location" className={styles['focused']} ref={ref}>
      {props.children}
    </div>
  );
}
