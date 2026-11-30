/**
 * The account's sessions for the devices window (WFE-402): fetched from the
 * homeserver when the window opens and again whenever {@link DeviceList.reload}
 * is called (after a rename or a sign-out). The list on screen stays while a
 * reload runs; a failure says why. Aborts with the window.
 */

import { useCallback, useEffect, useState } from 'react';

import { describeApiError } from '../../api/errors';
import { type MatrixDevice, fetchDevices } from '../../api/matrix/deviceList';
import type { MatrixSession } from '../../api/matrix/request';

/** What the window has of the list so far. */
type Load =
  | { readonly status: 'loading' }
  | { readonly status: 'failed'; readonly reason: string }
  | { readonly status: 'ready'; readonly devices: readonly MatrixDevice[] };

/** The loaded list and the way to load it again. */
export type DeviceList = {
  readonly load: Load;
  readonly reload: () => void;
};

/** The sessions of the account behind {@link session}. */
export function useDeviceList(session: MatrixSession): DeviceList {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [round, setRound] = useState(0);
  const { baseUrl, token } = session;

  useEffect(() => {
    const controller = new AbortController();
    void fetchDevices({ baseUrl, token }, controller.signal).then((result) => {
      if (controller.signal.aborted) {
        return;
      }
      setLoad(
        result.ok
          ? { status: 'ready', devices: result.value }
          : { status: 'failed', reason: describeApiError(result.error) },
      );
    });
    return () => {
      controller.abort();
    };
  }, [baseUrl, token, round]);

  const reload = useCallback(() => {
    setRound((previous) => previous + 1);
  }, []);
  return { load, reload };
}
