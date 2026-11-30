/**
 * Signing one session out from the devices window (WFE-402): `DELETE
 * /v3/devices/{id}`. A homeserver that wants the user to prove themselves
 * answers `uiaRequired`, which OAuth sessions always do: the window then points
 * at the account page instead of asking for a password it has no use for.
 */

import { useState } from 'react';

import { describeApiError } from '../../api/errors';
import { deleteDevice } from '../../api/matrix/devices';
import type { MatrixSession } from '../../api/matrix/request';

/** Where signing a session out stands. */
export type SignOutState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'elsewhere' }
  | { readonly kind: 'failed'; readonly reason: string };

/** The state of signing {@link deviceId} out, and the call that does it; {@link onSignedOut} runs once the homeserver has deleted it. */
export function useSignOut(
  session: MatrixSession,
  deviceId: string,
  onSignedOut: () => void,
): { readonly state: SignOutState; readonly run: () => void } {
  const [state, setState] = useState<SignOutState>({ kind: 'idle' });
  const run = (): void => {
    void deleteDevice(session, { deviceId }).then((result) => {
      if (!result.ok) {
        setState({ kind: 'failed', reason: describeApiError(result.error) });
      } else if (result.value.kind === 'uiaRequired') {
        setState({ kind: 'elsewhere' });
      } else {
        setState({ kind: 'idle' });
        onSignedOut();
      }
    });
  };
  return { state, run };
}
