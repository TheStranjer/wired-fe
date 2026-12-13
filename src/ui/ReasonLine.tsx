/**
 * The dim line above a post saying why the Connected timeline shows it
 * (decision 28). Purely presentational: `views/connectedReasons` words it.
 */
import type { JSX } from 'react';

import styles from './ReasonLine.module.css';

/** Why the post below is there, in one line. */
export function ReasonLine({ text }: { readonly text: string }): JSX.Element {
  return <p className={styles['reason']}>{text}</p>;
}
