/**
 * The devices window tests' scaffolding (WFE-402): the signed-in Matrix desk of
 * src/test/roomWindow with the devices window of its account opened, and an
 * MSW homeserver that answers the device endpoints and records what it was
 * asked.
 */
import { HttpResponse, type JsonBodyType, http } from 'msw';

import { MATRIX_PROFILE } from './matrixSession';
import { ACCOUNT, roomDesk } from './roomWindow';
import { server } from './server';
import type { StoredAccount } from '../accounts/accountStore';
import { type AppState, initialAppState } from '../state/appState';
import { devicesWindowOpen } from '../state/devicesWindow';
import { appReducer } from '../state/reducer';
import { windowId } from '../windows/model';

/** The id of the devices window of {@link ACCOUNT}. */
export const DEVICES_WINDOW = windowId(devicesWindowOpen(ACCOUNT.key).ref);

/** The wire form of one session of the list. */
export type WireDevice = {
  readonly device_id: string;
  readonly display_name?: string | null;
  readonly last_seen_ts?: number | null;
};

/** The desk of src/test/roomWindow with the devices window opened and active. */
export function devicesDesk(): AppState {
  return appReducer(roomDesk(), { type: 'windows', action: devicesWindowOpen(ACCOUNT.key) });
}

/** One call to a device endpoint. */
export type DeviceCall = {
  readonly method: string;
  readonly path: string;
  readonly body: string;
};

/** The base of the device endpoints of {@link ACCOUNT}'s homeserver. */
const DEVICES_URL = `${ACCOUNT.origin}/_matrix/client/v3/devices`;

/** How the homeserver answers a call to the device endpoints other than the list. */
export type Answer = { readonly status: number; readonly body: JsonBodyType };

/**
 * Serves {@link list} for `GET /devices` and {@link answer} for any call to one
 * device; the returned list gets every call, in order.
 */
export function serveDevices(list: readonly WireDevice[], answer: Answer): DeviceCall[] {
  const calls: DeviceCall[] = [];
  const record = async (request: Request): Promise<void> => {
    calls.push({
      method: request.method,
      path: new URL(request.url).pathname.replace('/_matrix/client', ''),
      body: await request.text(),
    });
  };
  server.use(
    http.get(DEVICES_URL, async ({ request }) => {
      await record(request);
      return HttpResponse.json({ devices: list });
    }),
    http.all(`${DEVICES_URL}/:id`, async ({ request }) => {
      await record(request);
      return HttpResponse.json(answer.body, { status: answer.status });
    }),
  );
  return calls;
}

/** Refuses the list call, as a homeserver that is down. */
export function refuseDevices(): void {
  server.use(
    http.get(DEVICES_URL, () =>
      HttpResponse.json({ errcode: 'M_FORBIDDEN', error: 'Not allowed' }, { status: 403 }),
    ),
  );
}

/** The devices window of {@link ACCOUNT} on a desk where it is signed in with {@link account}'s Matrix identity and, when {@link profiled}, an instance known to have Matrix. */
export function bareDevicesDesk(account: StoredAccount, profiled: boolean): AppState {
  const signedIn = appReducer(initialAppState(), {
    type: 'accounts',
    accounts: [account],
    activeKey: account.key,
  });
  const detected = profiled
    ? appReducer(signedIn, { type: 'profile', profile: MATRIX_PROFILE })
    : signedIn;
  return appReducer(detected, { type: 'windows', action: devicesWindowOpen(account.key) });
}
