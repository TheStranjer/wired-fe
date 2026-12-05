/**
 * The follows window (decision 13, WFE-460): the accounts of one list, oldest
 * at the top, above the window's client messages, in the same scrollback every
 * window has, so reaching the top asks for the older page. A row opens that
 * account's profile, placed as the click says. A hidden or empty list says so.
 */

import type { JSX } from 'react';

import { useFollowRows } from './FollowRow';
import { useFollows } from './useFollows';
import { useT } from '../../i18n/I18nProvider';
import { bufferFor } from '../../state/selectors';
import { useAppDispatch, useAppState } from '../../state/StateContext';
import { Scrollback } from '../../ui/Scrollback';
import { LineView } from '../../views/LineView';

/** The follows window {@link props.windowId}. */
export function FollowsWindow(props: { readonly windowId: string }): JSX.Element {
  const { windowId } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const t = useT();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  const which = win?.ref.which ?? 'followers';
  useFollows(windowId, win?.ref.target ?? '', which);
  const buffer = bufferFor(state, windowId);
  const rows = useFollowRows(windowId, which);
  return (
    <Scrollback
      label={win?.title ?? t('features.follows.log_label')}
      onReachTop={() => {
        dispatch({ type: 'requestOlder', windowId });
      }}
    >
      {[
        ...rows,
        ...buffer.lines.map((line) => <LineView key={line.key} line={line} windowId={windowId} />),
      ]}
    </Scrollback>
  );
}
