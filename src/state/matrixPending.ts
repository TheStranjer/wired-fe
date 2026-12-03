/**
 * The rooms an account has just joined or created and is waiting for `/sync`
 * to bring (WFE-420): until it does, a room window must not read as left. The
 * set belongs to the `matrix` slice (./matrixSync).
 */
import type { MatrixAccountState } from './matrixSync';
import type { SyncResponse } from '../api/schemas/matrix/sync';

/** A join or a creation of a room succeeded. */
export type MatrixAwaitedAction = {
  readonly type: 'matrixAwaited';
  readonly accountKey: string;
  readonly roomId: string;
};

/** The action that says {@link accountKey} has just joined or created room {@link roomId}. */
export function roomAwaited(accountKey: string, roomId: string): MatrixAwaitedAction {
  return { type: 'matrixAwaited', accountKey, roomId };
}

/**
 * The account waiting for room {@link roomId}; the same account when `/sync`
 * has already brought the room. {@link unsynced} says the account had no entry
 * yet, so the one made for it must not pass for an answered `/sync`.
 */
export function withAwaited(
  account: MatrixAccountState,
  roomId: string,
  unsynced: boolean,
): MatrixAccountState {
  if (account.rooms.has(roomId)) {
    return account;
  }
  return {
    ...account,
    pending: new Set(account.pending).add(roomId),
    awaitingFirstSync: account.awaitingFirstSync || unsynced,
  };
}

/** The rooms still awaited after {@link response}: none that any of its room sections lists. */
export function pendingAfter(
  pending: ReadonlySet<string>,
  response: SyncResponse,
): ReadonlySet<string> {
  const { join, leave, invite } = response.rooms;
  const listed = new Set([join, leave, invite].flatMap((section) => Object.keys(section)));
  return new Set([...pending].filter((roomId) => !listed.has(roomId)));
}
