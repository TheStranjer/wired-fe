/**
 * A fake Olm machine and a fake wasm module for the verification tests
 * (WFE-393): the machine knows the requests, identities and devices a test
 * puts in it and records the room events it is given; the module holds the
 * id classes, the identity classes and the static that makes a room request.
 */
import { vi } from 'vitest';

import { type FakeRequest, Id, OtherUserIdentity, OwnUserIdentity } from './verificationFakes';

/** The stand-in for the library's module. */
export const CRYPTO = {
  UserId: Id,
  DeviceId: Id,
  RoomId: Id,
  EventId: Id,
  DecryptionSettings: Id,
  TrustRequirement: { Untrusted: 0 },
  OwnUserIdentity,
  OtherUserIdentity,
  VerificationRequest: {
    request: (own: Id, device: Id, other: Id): string =>
      JSON.stringify({
        msgtype: 'm.key.verification.request',
        from_device: String(device),
        to: String(other),
        own: String(own),
      }),
  },
};

/** Builds the machine; {@link fakeMachine} gives it its type. */
function buildMachine() {
  const requests: FakeRequest[] = [];
  const identities = new Map<string, unknown>();
  const devices = new Map<string, unknown>();
  const machine = {
    userId: new Id('@me:x'),
    deviceId: new Id('MYDEVICE'),
    getVerificationRequests: vi.fn((user: Id) =>
      requests.filter((request) => request.otherUserId.value === user.value),
    ),
    getVerificationRequest: vi.fn((user: Id, flowId: string) =>
      requests.find((r) => r.otherUserId.value === user.value && r.flowId === flowId),
    ),
    receiveVerificationEvent: vi.fn<(event: string, room: Id) => Promise<void>>(async () => {
      await Promise.resolve();
    }),
    decryptRoomEvent: vi.fn<(event: string, room: Id, settings: Id) => Promise<{ event: string }>>(
      async () => await Promise.resolve({ event: '{}' }),
    ),
    getIdentity: vi.fn(async (user: Id) => await Promise.resolve(identities.get(user.value))),
    getDevice: vi.fn(
      async (_user: Id, device: Id) => await Promise.resolve(devices.get(device.value)),
    ),
  };
  return {
    /** Stands in for an `OlmMachine`; typed `never` because test support may not import the crypto layer. */
    machine: machine as never,
    fake: machine,
    requests,
    identities,
    devices,
  };
}

/** A fake machine and the state a test puts in it. */
type FakeMachine = ReturnType<typeof buildMachine>;

/** The machine of the account `@me:x`, device `MYDEVICE`. */
export function fakeMachine(): FakeMachine {
  return buildMachine();
}
