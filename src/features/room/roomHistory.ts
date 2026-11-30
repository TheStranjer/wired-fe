/**
 * Loading a room's older messages (WFE-370): pages of `/messages` (`dir=b`,
 * {@link PAGE_SIZE} events, the sync filter's lazy member loading) asked from
 * the timeline's own token and handed to the reducer as `matrixPaged`
 * actions. `older` asks one page from the `backToken`; `gap` keeps asking from
 * `gapBefore` until the gap is closed (a page reached events already known, or
 * the server ran out). Pure of React: the hook is ./useRoomHistory.
 */

import { WIRED_TIMELINE_FILTER } from '../../api/matrix/filter';
import { getRoomMessages } from '../../api/matrix/messages';
import { decryptPage } from '../../matrix/crypto/decryptSync';
import type { MatrixSession } from '../../matrix/session';
import {
  type MatrixPagedAction,
  type PagingMode,
  applyPage,
  pagingToken,
} from '../../state/matrixPaging';
import type { MatrixRoom } from '../../state/matrixSyncRoom';
import type { AppAction } from '../../state/reducer';

/** How many events one page asks for. */
const PAGE_SIZE = 30;

/** What {@link loadHistory} needs of the app. */
export type HistoryTarget = {
  readonly session: MatrixSession;
  readonly dispatch: (action: AppAction) => void;
  readonly roomId: string;
};

/**
 * Pages {@link room} the way {@link mode} says, one request after the other,
 * dispatching each page as it arrives. Resolves true when it is done (the
 * timeline has no token left to page from, or an `older` page arrived), false
 * when a request failed.
 */
export async function loadHistory(
  target: HistoryTarget,
  room: MatrixRoom,
  mode: PagingMode,
): Promise<boolean> {
  const { session, dispatch, roomId } = target;
  let current = room;
  let from = pagingToken(current, mode);
  while (from !== null) {
    const result = await getRoomMessages(session, {
      roomId,
      dir: 'b',
      from,
      limit: PAGE_SIZE,
      filter: WIRED_TIMELINE_FILTER,
    });
    if (!result.ok) {
      return false;
    }
    const chunk = await decryptPage(session.accountKey, roomId, result.value.chunk);
    const paged: MatrixPagedAction = {
      type: 'matrixPaged',
      accountKey: session.accountKey,
      roomId,
      mode,
      from,
      page: { ...result.value, chunk },
    };
    dispatch(paged);
    current = applyPage(current, paged);
    from = mode === 'gap' ? pagingToken(current, mode) : null;
  }
  return true;
}
