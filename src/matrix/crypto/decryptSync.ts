/**
 * Where decryption meets the rest of the app (WFE-389): the timeline events of
 * a `/sync` response and of a page of `/messages` are decrypted before they
 * reach the reducer, so a line is never first drawn encrypted and then redrawn.
 * It needs the account's machine to be open, as the crypto step of the sync
 * loop does (./syncStep); without one, events pass through still encrypted.
 * The sync loop calls this after the machine has had the response's room keys.
 */
import { watchRoomKeys } from './decryptRetry';
import { decryptRoomEvents } from './decryptRoom';
import { machineFor, machineStateFor } from './machineOwner';
import type { SyncResponse } from '../../api/schemas/matrix/sync';
import type { JoinedRoom } from '../../api/schemas/matrix/syncRoom';
import type { OlmMachine } from '../../crypto/machine';
import type { MatrixDecryptedAction } from '../../state/matrixDecrypted';
import type { TimelineEvent } from '../../state/matrixTimelineTypes';

/** The account's machine when it is open, else null. */
async function openMachineOf(accountKey: string): Promise<OlmMachine | null> {
  const opened = machineStateFor(accountKey) === 'open' ? machineFor(accountKey) : null;
  return opened === null ? null : await opened;
}

/** One joined room of a response with its timeline events decrypted. */
async function decryptJoined(
  machine: OlmMachine,
  accountKey: string,
  [roomId, joined]: readonly [string, JoinedRoom],
): Promise<readonly [string, JoinedRoom]> {
  const events = await decryptRoomEvents(machine, { accountKey, roomId }, joined.timeline.events);
  return [roomId, { ...joined, timeline: { ...joined.timeline, events: [...events] } }];
}

/**
 * {@link response} with the encrypted events of its joined rooms' timelines
 * decrypted; the response itself when the account's machine is not open. The
 * machine retries what stays unreadable when its key arrives, dispatching the
 * outcome to {@link dispatch}.
 */
export async function decryptResponse(
  accountKey: string,
  response: SyncResponse,
  dispatch: (action: MatrixDecryptedAction) => void,
): Promise<SyncResponse> {
  const machine = await openMachineOf(accountKey);
  if (machine === null) {
    return response;
  }
  watchRoomKeys(machine, accountKey, dispatch);
  const joined = await Promise.all(
    Object.entries(response.rooms.join).map(
      async (entry) => await decryptJoined(machine, accountKey, entry),
    ),
  );
  return { ...response, rooms: { ...response.rooms, join: Object.fromEntries(joined) } };
}

/** {@link chunk}, a page of room {@link roomId}'s history, with its encrypted events decrypted; as it is when the machine is not open. */
export async function decryptPage<E extends TimelineEvent>(
  accountKey: string,
  roomId: string,
  chunk: readonly E[],
): Promise<readonly E[]> {
  const machine = await openMachineOf(accountKey);
  return machine === null ? chunk : await decryptRoomEvents(machine, { accountKey, roomId }, chunk);
}
