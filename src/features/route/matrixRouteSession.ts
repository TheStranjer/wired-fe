/**
 * Which signed-in account opens a Matrix hash route (decision 4, WFE-375).
 * Matrix ids name their own server, so any account with Matrix can try: the
 * active account when it has a Matrix session, otherwise the first signed-in
 * account in store order that has one; nobody when none does.
 */

import type { StoredAccount } from '../../accounts/accountStore';
import type { MatrixSession } from '../../matrix/session';

/**
 * The Matrix session that opens a Matrix route: {@link sessionFor} asked for
 * the {@link active} account first, then for each of {@link accounts} in order.
 */
export function matrixRouteSession(
  active: StoredAccount | null,
  accounts: readonly StoredAccount[],
  sessionFor: (accountKey: string) => MatrixSession | null,
): MatrixSession | null {
  for (const account of [active, ...accounts]) {
    const session = account === null ? null : sessionFor(account.key);
    if (session !== null) {
      return session;
    }
  }
  return null;
}
