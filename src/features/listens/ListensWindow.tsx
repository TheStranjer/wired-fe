/**
 * The listens window (decisions 13 and 23): one account's listening history in
 * the same scrollback every window has, newest at the bottom, so reaching the
 * top asks for the older page. An empty history says so.
 */

import type { JSX } from 'react';

import styles from './ListensWindow.module.css';
import { useListens } from './useListens';
import { useT } from '../../i18n/I18nProvider';
import { listensHandle } from '../../state/listensWindow';
import { bufferFor } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { Scrollback } from '../../ui/Scrollback';
import { LineView } from '../../views/LineView';

/** The listens window {@link props.windowId}. */
export function ListensWindow(props: { readonly windowId: string }): JSX.Element {
  const { windowId } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const t = useT();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  useListens(windowId, win?.ref.target ?? '');
  const { lines, load } = bufferFor(state, windowId);
  const empty = load === 'loaded' && !lines.some((line) => line.kind === 'listen');
  const title = win?.title ?? t('features.listens.log_label');
  return (
    <Scrollback
      label={title}
      onReachTop={() => {
        dispatch({ type: 'requestOlder', windowId });
      }}
    >
      {[
        ...(empty
          ? [
              <p className={styles['notice']} key="notice">
                {t('features.listens.empty', { handle: listensHandle(title) })}
              </p>,
            ]
          : []),
        ...lines.map((line) => <LineView key={line.key} line={line} windowId={windowId} />),
      ]}
    </Scrollback>
  );
}
