/**
 * The loader of one listens window (decision 23): the account's listens through
 * the shared page loader, newest at the bottom, so they page older, catch up,
 * abort and report like any scrollback. An instance that answers 404 or 501
 * after all loses its `scrobbles` flag (decision 5).
 */

import { listScrobbles } from '../../api/endpoints/scrobbles';
import { useRefreshDeps } from '../../state/RefreshContext';
import { createSessionStore } from '../../storage/store';
import { dropScrobblesIfUnsupported } from '../../views/dropScrobbles';
import { usePagedBuffer } from '../../views/usePagedBuffer';

/** How many listens one page asks for: Wired's default. */
const LISTENS_PAGE_SIZE = 20;

/** Keep the listens window {@link windowId} filled with the listens of account {@link accountId}. */
export function useListens(windowId: string, accountId: string): void {
  const app = useRefreshDeps();
  usePagedBuffer(windowId, {
    fetchPage: async (session, page, signal) => {
      const answer = await listScrobbles(session, accountId, page, signal);
      if (!answer.ok) {
        const sink = { app, storage: createSessionStore('profiles') };
        dropScrobblesIfUnsupported(sink, session.origin, answer.error);
      }
      return answer;
    },
    deliver: (listens, where, at) => ({ type: 'listens', windowId: at, listens, where }),
    pageSize: LISTENS_PAGE_SIZE,
  });
}
