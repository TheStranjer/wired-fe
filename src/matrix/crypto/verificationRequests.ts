/**
 * Starts a verification (WFE-393): {@link requestOwnDevice} asks one or all of
 * the account's other devices, {@link requestUser} asks another user in a room.
 * The machine makes the request; the request that goes out is sent through the
 * host, and the session is then followed like an incoming one.
 */
import { machineOf, sendOut, track } from './verificationFlow';
import type { VerificationSession } from './verificationSession';
import { hostOf } from './verificationStore';
import { type CryptoModule, loadCrypto } from '../../crypto/load';
import type { OlmMachine, OutgoingRequest, VerificationRequest } from '../../crypto/machine';

/** A request and the message that asks. */
type Made = readonly [VerificationRequest, OutgoingRequest];

/** The request for one own device, or for all of them when {@link deviceId} is undefined; null when the machine does not know it. */
async function ownRequest(
  machine: OlmMachine,
  crypto: CryptoModule,
  deviceId: string | undefined,
): Promise<Made | null> {
  if (deviceId !== undefined) {
    const device = await machine.getDevice(machine.userId, new crypto.DeviceId(deviceId));
    return device?.requestVerification() ?? null;
  }
  const identity = await machine.getIdentity(machine.userId);
  return identity instanceof crypto.OwnUserIdentity ? await identity.requestVerification() : null;
}

/**
 * Asks to verify one of the account's own devices, or all of them when
 * {@link deviceId} is left out. Null when the machine is not open or does not
 * know the device or the account's identity.
 */
export async function requestOwnDevice(
  accountKey: string,
  deviceId?: string,
): Promise<VerificationSession | null> {
  const machine = await machineOf(accountKey);
  const made = machine === null ? null : await ownRequest(machine, await loadCrypto(), deviceId);
  if (made === null) {
    return null;
  }
  const entry = await track(accountKey, made[0], 'outgoing');
  await sendOut(accountKey, [made[1]]);
  return entry.session;
}

/** Where a room request goes: the user it asks and the room it is posted in. */
type RoomTarget = { readonly userId: string; readonly roomId: string };

/** Posts the request into the room and has the machine follow it; null when it cannot. */
async function roomRequest(
  accountKey: string,
  machine: OlmMachine,
  target: RoomTarget,
): Promise<VerificationRequest | null> {
  const crypto = await loadCrypto();
  const user = new crypto.UserId(target.userId);
  const identity = await machine.getIdentity(user);
  if (!(identity instanceof crypto.OtherUserIdentity)) {
    return null;
  }
  const content = crypto.VerificationRequest.request(machine.userId, machine.deviceId, user);
  const eventId = await hostOf()?.sendRoomEvent(accountKey, target.roomId, content);
  if (eventId === undefined || eventId === null) {
    return null;
  }
  return identity.requestVerification(
    new crypto.RoomId(target.roomId),
    new crypto.EventId(eventId),
  );
}

/**
 * Asks {@link userId} to verify, in {@link roomId} (a room we consider a DM
 * with them). Null when the machine is not open, does not know the user's
 * identity yet, or the request did not go into the room.
 */
export async function requestUser(
  accountKey: string,
  userId: string,
  roomId: string,
): Promise<VerificationSession | null> {
  const machine = await machineOf(accountKey);
  const request =
    machine === null ? null : await roomRequest(accountKey, machine, { userId, roomId });
  if (request === null) {
    return null;
  }
  const entry = await track(accountKey, request, 'outgoing');
  await sendOut(accountKey, []);
  return entry.session;
}
