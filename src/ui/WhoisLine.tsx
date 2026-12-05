/**
 * One `***` line of the whois block (./WhoisBlock), whose stylesheet it
 * shares; detail lines indent past the marker. Purely presentational.
 */
import type { JSX, ReactNode } from 'react';

import styles from './WhoisBlock.module.css';

/** The marker and the line's content after it. */
export function WhoisLine(props: {
  readonly indent?: boolean;
  readonly children: ReactNode;
}): JSX.Element {
  const { indent = false, children } = props;
  return (
    <div className={styles['line']}>
      <span aria-hidden="true" className={styles['marker']}>
        ***
      </span>
      {indent ? '   ' : ' '}
      {children}
    </div>
  );
}
