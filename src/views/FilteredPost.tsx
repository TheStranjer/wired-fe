/**
 * The reader's filters around one post (decision 15): a matched post is its
 * notice until opened, an opened one keeps the notice above it, and a `blur`
 * match covers its media. A post no filter matches is drawn as it is.
 */
import type { JSX, ReactNode } from 'react';

import { viewerFor, type PostLineTarget } from './postLineProps';
import { postView } from './postView';
import { useRowRef } from './useRowRef';
import { labelForStatus } from '../state/bufferSelection';
import { isCollapsed, lineVerdict } from '../state/filterContext';
import { shownKey } from '../state/filterState';
import { bufferFor, displayFor } from '../state/selectors';
import { useAppDispatch, useAppState } from '../state/StateContext';
import { CollapsedPost, FilteredNotice } from '../ui/FilteredNotice';

/** Props of {@link FilteredPost}: the line, and how to draw the post itself. */
type FilteredPostProps = PostLineTarget & {
  readonly children: (blur: boolean) => ReactNode;
};

/** The collapsed entry of one filtered post, selected and scrolled to like any other. */
function Collapsed(props: PostLineTarget & { readonly titles: readonly string[] }): JSX.Element {
  const { windowId, lineKey, status, titles } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const buffer = bufferFor(state, windowId);
  const selected = buffer.selectedKey === lineKey;
  const rowRef = useRowRef(selected);
  return (
    <CollapsedPost
      density={displayFor(state, windowId).density}
      fullHandle={postView(status, viewerFor(state, windowId)).author.fullHandle}
      label={labelForStatus(buffer, status.id) ?? ''}
      onSelect={() => {
        dispatch({ type: 'select', windowId, key: lineKey });
      }}
      onToggle={() => {
        dispatch({ type: 'toggleFiltered', key: shownKey(status) });
      }}
      ref={rowRef}
      selected={selected}
      titles={titles}
    />
  );
}

/** One post as the reader's filters let it be seen. */
export function FilteredPost(props: FilteredPostProps): ReactNode {
  const { windowId, lineKey, status, children } = props;
  const state = useAppState();
  const dispatch = useAppDispatch();
  const verdict = lineVerdict(state, windowId, { lineKey, status });
  if (verdict === null || verdict.titles.length === 0) {
    return children(verdict?.blur ?? false);
  }
  if (isCollapsed(state, verdict, status)) {
    return (
      <Collapsed lineKey={lineKey} status={status} titles={verdict.titles} windowId={windowId} />
    );
  }
  return (
    <>
      <FilteredNotice
        density={displayFor(state, windowId).density}
        label={labelForStatus(bufferFor(state, windowId), status.id) ?? ''}
        onToggle={() => {
          dispatch({ type: 'toggleFiltered', key: shownKey(status) });
        }}
        open
        titles={verdict.titles}
      />
      {children(verdict.blur)}
    </>
  );
}
