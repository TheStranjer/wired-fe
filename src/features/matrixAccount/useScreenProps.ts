/**
 * The account of a Matrix account window as its screens need it (WFE-356):
 * the Matrix user id and the two connections, kept the same object for as long
 * as the account's token and homeserver hold, so a call made once per screen
 * is not made again on every render. Null when the account is signed out, has
 * no Matrix identity, or its instance no longer has the `matrix` capability.
 */

import { useMemo } from 'react';

import type { ScreenProps } from './screenProps';
import { matrixMediaSession, matrixUserId } from '../../state/roomWindow';
import { accountByKey } from '../../state/selectors';
import { useAppState } from '../../state/StateContext';

/** The screen props of the account {@link accountKey}, or null when it has none to give. */
export function useScreenProps(accountKey: string | null): ScreenProps | null {
  const state = useAppState();
  const account = accountByKey(state, accountKey);
  const homeserver = matrixMediaSession(state, accountKey);
  const userId = matrixUserId(state, accountKey);
  const origin = account?.origin ?? null;
  const baseUrl = homeserver?.baseUrl ?? null;
  const token = account?.token ?? null;
  return useMemo(() => {
    if (accountKey === null || origin === null || baseUrl === null || userId === '') {
      return null;
    }
    return { accountKey, userId, matrix: { baseUrl, token }, api: { origin, token } };
  }, [accountKey, origin, baseUrl, token, userId]);
}
