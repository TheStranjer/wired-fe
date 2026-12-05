/**
 * The seam between the boxes and where unsent drafts are kept (WFE-465): the
 * composition root provides the shelf over src/storage, which the views never
 * import. Without a provider nothing is kept and nothing is restored.
 */

import { createContext, use, useSyncExternalStore } from 'react';
import type { JSX, ReactNode } from 'react';

import type { DraftShelf } from '../state/drafts';

/** The shelf of a tree with no provider: it holds nothing. */
const NO_DRAFTS: DraftShelf = {
  list: () => [],
  find: () => null,
  put: () => undefined,
  remove: () => undefined,
  subscribe: () => () => undefined,
  version: () => 0,
};

const DraftShelfContext = createContext<DraftShelf>(NO_DRAFTS);

/** Put {@link shelf} in front of {@link children}. */
export function DraftShelfProvider(props: {
  readonly shelf: DraftShelf;
  readonly children: ReactNode;
}): JSX.Element {
  return <DraftShelfContext value={props.shelf}>{props.children}</DraftShelfContext>;
}

/** The shelf the app lends, without following its changes. */
export function useDraftShelf(): DraftShelf {
  return use(DraftShelfContext);
}

/** The shelf the app lends; the caller renders again when its drafts change. */
export function useShownDrafts(): DraftShelf {
  const shelf = use(DraftShelfContext);
  useSyncExternalStore(shelf.subscribe, shelf.version);
  return shelf;
}
