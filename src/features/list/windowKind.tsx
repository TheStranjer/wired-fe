/**
 * The `list` window kind: one list's timeline, the view `/list <title>` opens,
 * with the list's id as its target. Pages come from the list timeline endpoint
 * through the shared loader and scrollback (src/views/TimelineWindow). Plain
 * text typed here is a post as the window's account; the post is confirmed
 * rather than added to the lines, since the list need not hold its author.
 * While no pane draws it, {@link ListCatchUp} answers its catch-ups.
 */

import type { JSX } from 'react';

import { listTimeline } from '../../api/endpoints/lists';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import { useAppState } from '../../state/StateContext';
import type { WindowKindDefinition } from '../../state/windowKind';
import { TimelineCatchUp, TimelineWindow } from '../../views/TimelineWindow';
import type { FetchPage } from '../../views/useTimeline';

/** The window {@link windowId} and the pages of the list its target names. */
function useListWindow(windowId: string) {
  const win = useAppState().windows.windows.find((candidate) => candidate.id === windowId);
  const target = win?.ref.target ?? '';
  const fetchPage: FetchPage = async (session, page, signal) =>
    await listTimeline(session, target, page, signal);
  return { title: win?.title ?? '', fetchPage };
}

/** The list window: it pages the list its window's target names. */
function ListWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const { title, fetchPage } = useListWindow(windowId);
  return <TimelineWindow fetchPage={fetchPage} label={title} windowId={windowId} />;
}

/** The list window's catch-up while no pane draws it (decision 21). */
function ListCatchUp({ windowId }: { readonly windowId: string }): JSX.Element {
  const { fetchPage } = useListWindow(windowId);
  return <TimelineCatchUp fetchPage={fetchPage} windowId={windowId} />;
}

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'list',
  topic: (window) => window.title,
  Component: ListWindow,
  CatchUp: ListCatchUp,
  onPost: postAsWindowAccount,
};
