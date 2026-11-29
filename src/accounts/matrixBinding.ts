/**
 * Binding a fresh login to Matrix (decision 20): once the token of a login
 * that asked for the Matrix scopes has arrived, `whoami` confirms the
 * homeserver took it and put it on the device this sign-in named. When it
 * does, the account stores `{ userId, deviceId }`; when the call fails or
 * reports another device, the account keeps its fedi session, has no Matrix,
 * and one info line says so.
 */

import type { AccountMatrix } from './accountStore';
import type { PendingMatrix } from './pendingLogin';
import { getWhoami } from '../api/matrix/whoami';
import { t } from '../i18n/translate';

/** What binding produced: the Matrix identity (or null) and the line to show when there is none. */
export type MatrixBinding = {
  readonly matrix: AccountMatrix | null;
  readonly notice: string | null;
};

/** No Matrix asked for, so nothing to say. */
const NOT_ASKED: MatrixBinding = { matrix: null, notice: null };

/**
 * The Matrix identity of the account {@link account} just signed in with
 * {@link account.token}, when the login asked for Matrix ({@link pending}):
 * `whoami` at the pending base URL must answer and name the pending device id.
 * Otherwise the identity is null and the notice says Matrix is unavailable for
 * the account's handle. A login that did not ask for Matrix binds nothing and
 * says nothing.
 */
export async function bindMatrix(
  pending: PendingMatrix | null | undefined,
  account: { readonly token: string; readonly handle: string },
): Promise<MatrixBinding> {
  if (pending === null || pending === undefined) {
    return NOT_ASKED;
  }
  const whoami = await getWhoami({ baseUrl: pending.baseUrl, token: account.token });
  if (whoami.ok && whoami.value.deviceId === pending.deviceId) {
    return {
      matrix: { userId: whoami.value.userId, deviceId: pending.deviceId },
      notice: null,
    };
  }
  return {
    matrix: null,
    notice: t('accounts.matrix_unavailable', { handle: account.handle, enable: 'enable' }),
  };
}
