/**
 * The events of one room through the account's Olm machine (WFE-389): every
 * encrypted one is decrypted, and the ones that could not be are held in the
 * room's undecryptable set (./undecryptable) for a retry when their key
 * arrives (./decryptRetry); one that waits for a key is also reported
 * (./missingSession). Events that are not encrypted pass through as they
 * are, the same objects.
 */
import { decryptEvent, isEncrypted } from './decrypt';
import { reportMissing } from './missingSession';
import { type RoomScope, track } from './undecryptable';
import type { OlmMachine } from '../../crypto/machine';
import type { TimelineEvent } from '../../state/matrixTimelineTypes';

/** {@link events} of {@link scope}, in the same order, each decrypted when it is encrypted. */
export async function decryptRoomEvents<E extends TimelineEvent>(
  machine: OlmMachine,
  scope: RoomScope,
  events: readonly E[],
): Promise<readonly E[]> {
  return await Promise.all(
    events.map(async (event) => {
      if (!isEncrypted(event)) {
        return event;
      }
      const result = await decryptEvent(machine, scope.roomId, event);
      track(scope, event, result);
      reportMissing(scope, result);
      return result;
    }),
  );
}
