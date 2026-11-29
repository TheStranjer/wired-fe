/**
 * Scrollback of a Matrix room (WFE-370): one page of `/messages` (`dir=b`)
 * that a room window asked for arrives as a `matrixPaged` action. A page
 * either extends the timeline backwards (`older`, from the `backToken`) or
 * fills the gap a limited `/sync` left (`gap`, from `gapBefore`). Its `state`
 * (the members lazy loading names) goes into the room's members. A page whose
 * `from` is no longer the token the timeline holds is stale (a sync moved the
 * gap, or the same page already arrived) and changes nothing.
 */
import { applyMemberEvents } from './matrixMembers';
import type { MatrixRoom } from './matrixSyncRoom';
import { fillGap, prependHistory } from './matrixTimeline';
import type { MessagesPage } from '../api/matrix/messages';

/** What a page extends: the timeline's start, or the gap before its newest run. */
export type PagingMode = 'older' | 'gap';

/** One page of a room's history arrived for an account. */
export type MatrixPagedAction = {
  readonly type: 'matrixPaged';
  readonly accountKey: string;
  readonly roomId: string;
  readonly mode: PagingMode;
  /** The token the page was asked from. */
  readonly from: string;
  readonly page: Pick<MessagesPage, 'chunk' | 'state' | 'end'>;
};

/** The token {@link mode} pages a room's timeline from; null when there is nothing to page. */
export function pagingToken(room: MatrixRoom, mode: PagingMode): string | null {
  return mode === 'gap' ? room.timeline.gapBefore : room.timeline.backToken;
}

/** {@link room} with the page of {@link action} applied; the same room when the page is stale. */
export function applyPage(room: MatrixRoom, action: MatrixPagedAction): MatrixRoom {
  if (pagingToken(room, action.mode) !== action.from) {
    return room;
  }
  const { chunk, state, end } = action.page;
  return {
    ...room,
    members: applyMemberEvents(room.members, state),
    timeline:
      action.mode === 'gap'
        ? fillGap(room.timeline, chunk, end)
        : prependHistory(room.timeline, chunk, end),
  };
}
