/**
 * Retrying the undecryptable events when a room key arrives (WFE-389). The
 * machine calls back with the sessions whose keys it just got
 * (`registerRoomKeyUpdatedCallback`); only the events held for those sessions
 * (./undecryptable) are decrypted again, and what the retry made of them goes
 * to the app state as one `matrixDecrypted` action per room.
 */
import { decryptRoomEvents } from './decryptRoom';
import { waitingFor } from './undecryptable';
import type { OlmMachine } from '../../crypto/machine';
import type { MatrixDecryptedAction } from '../../state/matrixDecrypted';

/** Where retried events go. */
type Dispatch = (action: MatrixDecryptedAction) => void;

/** The machines that already call back. */
const WATCHED = new WeakSet<OlmMachine>();

/** What the callback tells of one session: where it is used and its id. */
type KeyInfo = { readonly roomId: { readonly toString: () => string }; readonly sessionId: string };

/** Retries the events of one room that wait for the session {@link key}. */
async function retry(
  machine: OlmMachine,
  accountKey: string,
  key: { readonly roomId: string; readonly sessionId: string },
): Promise<MatrixDecryptedAction | null> {
  const scope = { accountKey, roomId: key.roomId };
  const waiting = waitingFor(scope, key.sessionId);
  if (waiting.length === 0) {
    return null;
  }
  const events = await decryptRoomEvents(machine, scope, waiting);
  return { type: 'matrixDecrypted', accountKey, roomId: key.roomId, events };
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
      const key = { roomId: info.roomId.toString(), sessionId: info.sessionId };
      const action = await retry(machine, accountKey, key);
      if (action !== null) {
        dispatch(action);
      }
    }
  });
}
