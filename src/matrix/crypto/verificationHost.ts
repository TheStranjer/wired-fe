/**
 * The app's side of the verification module (WFE-393): how its requests get
 * sent. A request the machine hands back goes out through
 * {@link triggerOutgoing} together with the machine's queue, and the room
 * message that asks another user to verify is posted as the account.
 */
import * as v from 'valibot';

import { triggerOutgoing } from './outgoingTrigger';
import type { VerificationHost } from './verificationStore';
import { sendEvent } from '../../api/matrix/send';
import { newTxnId } from '../../api/matrix/txnId';
import type { RefreshDeps } from '../../state/refreshSession';
import { matrixSessionFor } from '../session';

/** The JSON text of an event content, as an object; null when it is not one. */
const ContentSchema = v.pipe(v.string(), v.parseJson(), v.record(v.string(), v.unknown()));

/** The host of the accounts of {@link deps}. */
export function verificationHost(deps: RefreshDeps): VerificationHost {
  return {
    send: async (accountKey, requests) => {
      await triggerOutgoing(deps, accountKey, requests);
    },
    sendRoomEvent: async (accountKey, roomId, content) => {
      const session = matrixSessionFor(deps, accountKey);
      const parsed = v.safeParse(ContentSchema, content);
      if (session === null || !parsed.success) {
        return null;
      }
      const sent = await sendEvent(session, {
        roomId,
        type: 'm.room.message',
        txnId: newTxnId(),
        content: parsed.output,
      });
      return sent.ok ? sent.value : null;
    },
  };
}
