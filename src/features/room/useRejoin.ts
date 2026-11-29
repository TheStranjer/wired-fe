/**
 * Joining a room again from its window (WFE-382): the Join button of a room
 * the account has left joins it by id as the window's account, through its
 * Matrix session. What changes shows up by itself: the next `/sync` delivers
 * the room and the window shows it. A call that fails, or an account with no
 * session, prints an error line in the status window instead.
 */

import { useCallback } from 'react';

import { describeApiError } from '../../api/errors';
import { joinRoom } from '../../api/matrix/join';
import { useT } from '../../i18n/I18nProvider';
import { useMatrixSession } from '../../matrix/session';
import { printAction } from '../../state/appState';
import { useAppDispatch } from '../../state/StateContext';
import { STATUS_WINDOW_ID } from '../../windows/model';

/** The handler that joins {@link roomId} as {@link accountKey}; {@link name} is what an error line calls the room. */
export function useRejoin(accountKey: string | null, roomId: string, name: string): () => void {
  const session = useMatrixSession(accountKey);
  const dispatch = useAppDispatch();
  const t = useT();
  return useCallback(() => {
    const report = (reason: string): void => {
      const text = t('features.rooms.join_failed', { name, reason });
      dispatch(printAction(STATUS_WINDOW_ID, 'error', text));
    };
    if (session === null) {
      report(t('features.rooms.no_session'));
      return;
    }
    void joinRoom(session, { roomIdOrAlias: roomId }).then((result) => {
      if (!result.ok) {
        report(describeApiError(result.error));
      }
    });
  }, [session, dispatch, t, roomId, name]);
}
