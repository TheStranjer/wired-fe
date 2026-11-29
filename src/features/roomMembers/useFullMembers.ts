/**
 * Fetches the full member list of a room when its members window opens
 * (WFE-379): with lazy loading `/sync` delivers only some of the members, so
 * until the roster is complete the window asks the homeserver for all of them
 * (`getRoomMembers`) and hands the answer to the reducer, which folds it in
 * and marks the roster complete. Aborts with the window.
 */

import { useEffect, useState } from 'react';

import { describeApiError } from '../../api/errors';
import { getRoomMembers } from '../../api/matrix/members';
import { t } from '../../i18n/translate';
import type { RoomRef } from '../../state/roomMembersWindow';
import { matrixMediaSession } from '../../state/roomWindow';
import { useAppDispatch, useAppState } from '../../state/StateContext';

/**
 * Why the full list is not coming, or null while it is, or once it is
 * complete: the account has no Matrix homeserver to ask, or the homeserver
 * refused. {@link complete} is whether the roster already is.
 */
export function useFullMembers(ref: RoomRef, complete: boolean): string | null {
  const dispatch = useAppDispatch();
  const session = matrixMediaSession(useAppState(), ref.accountKey);
  const baseUrl = session?.baseUrl ?? null;
  const token = session?.token ?? null;
  const [failure, setFailure] = useState<string | null>(null);
  const { accountKey, roomId } = ref;

  useEffect(() => {
    if (complete || baseUrl === null) {
      return;
    }
    const controller = new AbortController();
    void getRoomMembers({ baseUrl, token }, { roomId }, controller.signal).then((result) => {
      if (controller.signal.aborted) {
        return;
      }
      if (result.ok) {
        dispatch({ type: 'matrixMembersLoaded', accountKey, roomId, events: result.value });
      } else {
        setFailure(describeApiError(result.error));
      }
    });
    return () => {
      controller.abort();
    };
  }, [complete, baseUrl, token, accountKey, roomId, dispatch]);

  return complete || baseUrl !== null ? failure : t('features.room_members.no_session');
}
