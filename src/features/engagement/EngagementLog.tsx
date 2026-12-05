/**
 * The scrollback of an engagement list (WFE-458): its rows, then what it says
 * when there is nobody, then the window's client messages.
 */

import type { JSX } from 'react';

import styles from './EngagementWindow.module.css';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import { bufferFor } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { Scrollback } from '../../ui/Scrollback';
import { LineView } from '../../views/LineView';

/** Props of {@link EngagementLog}. */
type LogProps = {
  readonly windowId: string;
  /** The accessible name of the log. */
  readonly title: string;
  readonly rows: readonly JSX.Element[];
  /** What to say once the list has loaded and is empty; null while it has rows. */
  readonly empty: MessageKey | null;
};

/** One engagement list as a scrollback; reaching the top asks for the older page. */
export function EngagementLog(props: LogProps): JSX.Element {
  const { windowId, title, rows, empty } = props;
  const dispatch = useAppDispatch();
  const t = useT();
  const { lines, load } = bufferFor(useAppState(), windowId);
  const notice =
    empty !== null && load === 'loaded'
      ? [
          <p className={styles['notice']} key="notice">
            {t(empty)}
          </p>,
        ]
      : [];
  return (
    <Scrollback
      label={title}
      onReachTop={() => {
        dispatch({ type: 'requestOlder', windowId });
      }}
    >
      {[
        ...rows,
        ...notice,
        ...lines.map((line) => <LineView key={line.key} line={line} windowId={windowId} />),
      ]}
    </Scrollback>
  );
}
