/**
 * The `list` window kind: one list's timeline, the view `/list <title>` opens,
 * with the list's id as its target. Pages come from the list timeline endpoint
 * through the shared loader and scrollback (src/views/TimelineWindow). Plain
 * text typed here is a post as the window's account; the post is confirmed
 * rather than added to the lines, since the list need not hold its author.
 */

import type { JSX } from 'react';

import { listTimeline } from '../../api/endpoints/lists';
import { postAsWindowAccount } from '../../state/postAsWindowAccount';
import { useAppState } from '../../state/StateContext';
import type { WindowKindDefinition } from '../../state/windowKind';
import { TimelineWindow } from '../../views/TimelineWindow';
import type { FetchPage } from '../../views/useTimeline';

/** The list window: it pages the list its window's target names. */
function ListWindow({ windowId }: { readonly windowId: string }): JSX.Element {
  const state = useAppState();
  const win = state.windows.windows.find((candidate) => candidate.id === windowId);
  const target = win?.ref.target ?? '';
  const fetchPage: FetchPage = async (session, page, signal) =>
    await listTimeline(session, target, page, signal);
  return <TimelineWindow fetchPage={fetchPage} label={win?.title ?? ''} windowId={windowId} />;
}

/** The self-registered definition src/app/windowKinds.ts collects. */
export const windowKind: WindowKindDefinition = {
  kind: 'list',
  topic: (window) => window.title,
  Component: ListWindow,
  onPost: postAsWindowAccount,
};
