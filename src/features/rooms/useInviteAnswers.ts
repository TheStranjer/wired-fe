/**
 * Answering an invite from the rooms window (WFE-368): Accept joins the room
 * and Decline leaves it, both as the window's account through its Matrix
 * session. What changes shows up by itself: the next `/sync` moves the invite
 * out of the invites and, on a join, the room into the list; until then a
 * joined room is awaited (WFE-420), so its window does not read as left. A call
 * that fails, or an account with no session, prints an error line in the status
 * window instead. Accepting a direct invite also records the room in
 * `m.direct` (WFE-421); a failure there prints a line and the join stands.
 */

import { useCallback } from 'react';

import type { InviteRow } from './roomList';
import { type ApiError, describeApiError } from '../../api/errors';
import { joinRoom } from '../../api/matrix/join';
import { leaveRoom } from '../../api/matrix/membership';
import { recordDirectRoom } from '../../commands/matrixRecordDirect';
import { useT } from '../../i18n/I18nProvider';
import type { MessageKey } from '../../i18n/messages';
import { type Result, ok } from '../../lib/result';
import { type MatrixSession, useMatrixSession } from '../../matrix/session';
import { printAction } from '../../state/appState';
import { roomAwaited } from '../../state/matrixPending';
import { useAppDispatch } from '../../state/StateContext';
import { STATUS_WINDOW_ID } from '../../windows/model';

/**
 * What answers an invite: one call about a room, whether it joins it, the
 * message that says it failed, and what follows it.
 */
type Answer = {
  readonly call: (session: MatrixSession, roomId: string) => Promise<Result<unknown, ApiError>>;
  readonly joins: boolean;
  readonly failed: MessageKey;
  /** What to do once the call has succeeded, and the message that says that failed. */
  readonly after?: {
    readonly call: (
      session: MatrixSession,
      invite: InviteRow,
    ) => Promise<Result<unknown, ApiError>>;
    readonly failed: MessageKey;
  };
};

/** Records the room of a direct invite in `m.direct` under the inviter; other invites need nothing. */
async function recordIfDirect(
  session: MatrixSession,
  invite: InviteRow,
): Promise<Result<unknown, ApiError>> {
  if (!invite.isDirect) {
    return ok(undefined);
  }
  const { inviter: userId, roomId } = invite;
  return await recordDirectRoom(session, { me: session.userId, userId, roomId });
}

/** Accepting: join the room by its id, then record it when it is a direct chat. */
const ACCEPT: Answer = {
  call: async (session, roomId) => await joinRoom(session, { roomIdOrAlias: roomId }),
  joins: true,
  failed: 'features.rooms.join_failed',
  after: { call: recordIfDirect, failed: 'features.rooms.direct_failed' },
};

/** Declining: leave the room, which turns the invite down. */
const DECLINE: Answer = {
  call: async (session, roomId) => await leaveRoom(session, { roomId }),
  joins: false,
  failed: 'features.rooms.leave_failed',
};

/** What the window does with an invite: the two answers. */
export type InviteAnswers = {
  readonly accept: (invite: InviteRow) => void;
  readonly decline: (invite: InviteRow) => void;
};

/** The handler that gives {@link answer} for the invites of {@link accountKey}. */
function useAnswer(accountKey: string | null, answer: Answer): (invite: InviteRow) => void {
  const session = useMatrixSession(accountKey);
  const dispatch = useAppDispatch();
  const t = useT();
  return useCallback(
    (invite) => {
      const report = (reason: string, failed = answer.failed): void => {
        const text = t(failed, { name: invite.name, reason });
        dispatch(printAction(STATUS_WINDOW_ID, 'error', text));
      };
      if (session === null) {
        report(t('features.rooms.no_session'));
        return;
      }
      void answer.call(session, invite.roomId).then(async (result) => {
        if (!result.ok) {
          report(describeApiError(result.error));
          return;
        }
        if (answer.joins) {
          dispatch(roomAwaited(session.accountKey, invite.roomId));
        }
        const followed = await answer.after?.call(session, invite);
        if (followed?.ok === false) {
          report(describeApiError(followed.error), answer.after?.failed);
        }
      });
    },
    [session, dispatch, t, answer],
  );
}

/** Accept and decline for the invites of {@link accountKey}'s rooms window. */
export function useInviteAnswers(accountKey: string | null): InviteAnswers {
  return { accept: useAnswer(accountKey, ACCEPT), decline: useAnswer(accountKey, DECLINE) };
}
