/**
 * Retrying the undecryptable events when a room key arrives (WFE-389). The
 * machine calls back with the sessions whose keys it just got
 * (`registerRoomKeyUpdatedCallback`); only the events held for those sessions
 * (./undecryptable) are decrypted again, and what the retry made of them goes
 * to the app state as one `matrixDecrypted` action per room.
 */
import { decryptRoomEvents } from './decryptRoom';
import { type RoomScope, waitingFor } from './undecryptable';
import type { OlmMachine } from '../../crypto/machine';
import type { MatrixDecryptedAction } from '../../state/matrixDecrypted';

/** Where retried events go. */
type Dispatch = (action: MatrixDecryptedAction) => void;

/** The machines that already call back. */
const WATCHED = new WeakSet<OlmMachine>();

/** What the callback tells of one session: where it is used and its id. */
type KeyInfo = { readonly roomId: { readonly toString: () => string }; readonly sessionId: string };

/** One Megolm session of one room of one account. */
export type SessionRef = RoomScope & { readonly sessionId: string };

/** Retries the events of one room that wait for the session {@link ref}. */
async function retry(machine: OlmMachine, ref: SessionRef): Promise<MatrixDecryptedAction | null> {
  const scope = { accountKey: ref.accountKey, roomId: ref.roomId };
  const waiting = waitingFor(scope, ref.sessionId);
  if (waiting.length === 0) {
    return null;
  }
  const events = await decryptRoomEvents(machine, scope, waiting);
  return { type: 'matrixDecrypted', accountKey: ref.accountKey, roomId: ref.roomId, events };
}

/**
 * Retries the undecryptable events of the session {@link ref} with
 * {@link machine} and dispatches what came of them to {@link dispatch}; does
 * nothing when no event waits for it. The restore of backed-up keys (WFE-398)
 * calls this for each session it imports.
 */
export async function retrySession(
  machine: OlmMachine,
  ref: SessionRef,
  dispatch: Dispatch,
): Promise<void> {
  const action = await retry(machine, ref);
  if (action !== null) {
    dispatch(action);
  }
}

/**
 * Makes {@link machine} of {@link accountKey} retry the undecryptable events
 * of each session whose key it receives, dispatching the result to
 * {@link dispatch}. Does nothing for a machine it already watches.
 */
export function watchRoomKeys(machine: OlmMachine, accountKey: string, dispatch: Dispatch): void {
  if (WATCHED.has(machine)) {
    return;
  }
  WATCHED.add(machine);
  machine.registerRoomKeyUpdatedCallback(async (infos: readonly KeyInfo[]) => {
    for (const info of infos) {
      const ref = { accountKey, roomId: info.roomId.toString(), sessionId: info.sessionId };
      await retrySession(machine, ref, dispatch);
    }
  });
}
