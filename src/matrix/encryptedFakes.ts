/**
 * The scaffolding of the encrypted send tests (WFE-391): a fake Olm machine and
 * a fake library that write each call into one log, and a `fetch` that writes
 * each request into the same log, so a test can read the order claim, share,
 * encrypt, send as it happened. Nothing reaches a network or the wasm.
 */
import { vi } from 'vitest';

import { machineFor } from './crypto/machineOwner';
import { ensureFullMembers } from './crypto/tracking';
import { type DeviceBehaviour, deviceLists } from './deviceListFakes';
import type { OlmMachine } from '../crypto/machine';

/** The calls and requests in the order they happened. */
export type Log = string[];

/** A stand-in for a library id: it keeps its text. */
class Id {
  readonly value: string;
  constructor(value: string) {
    this.value = value;
  }
}

/** The settings the library is given, as the fake keeps them. */
class SeenSettings {
  algorithm = 0;
  historyVisibility = 0;
  rotationPeriod = 0n;
  rotationPeriodMessages = 0n;
  sharingStrategy = '';
}

/** The parts of the library the encrypted send uses. */
export const FAKE_LIB = {
  UserId: Id,
  RoomId: Id,
  EncryptionSettings: SeenSettings,
  EncryptionAlgorithm: { MegolmV1AesSha2: 1 },
  HistoryVisibility: { Invited: 10, Joined: 11, Shared: 12, WorldReadable: 13 },
  CollectStrategy: {
    errorOnUnverifiedUserProblem: (): string => 'errorOnUnverifiedUserProblem',
  },
};

/** What a fake machine did, besides the {@link Log}. */
export type Seen = {
  readonly tracked: string[][];
  /** The users whose devices the machine knew at each claim and share. */
  readonly known: string[][];
  readonly claimed: string[][];
  readonly shared: { users: string[]; settings: SeenSettings }[];
  readonly encrypted: { type: string; text: string }[];
};

/** How a fake machine behaves; by default every call works. */
export type Behaviour = DeviceBehaviour & {
  /** Awaited at the start of every share; lets a test hold a send in the middle. */
  readonly beforeShare?: () => Promise<void>;
  /** Makes the claim return nothing, as when every device has a session. */
  readonly noClaim?: boolean;
  /** Makes the share throw. */
  readonly shareFails?: boolean;
};

/** A fake machine writing into {@link log}, and what it saw. */
export function fakeMachine(
  log: Log,
  behaviour: Behaviour = {},
): { machine: OlmMachine; seen: Seen } {
  const seen: Seen = { tracked: [], known: [], claimed: [], shared: [], encrypted: [] };
  const ids = (users: Id[]): string[] => users.map((user) => user.value);
  const devices = deviceLists(log, behaviour, seen);
  const machine = {
    updateTrackedUsers: devices.updateTrackedUsers,
    outgoingRequests: devices.outgoingRequests,
    markRequestAsSent: devices.markRequestAsSent,
    getMissingSessions: async (users: Id[]) => {
      await Promise.resolve();
      log.push('claim');
      seen.claimed.push(ids(users));
      devices.note(ids(users));
      return behaviour.noClaim === true ? null : { id: 'claim-1', type: 2, body: '{"timeout":1}' };
    },
    shareRoomKey: async (_room: Id, users: Id[], settings: SeenSettings) => {
      log.push('share');
      await behaviour.beforeShare?.();
      if (behaviour.shareFails === true) {
        throw new Error('no key to share');
      }
      seen.shared.push({ users: ids(users), settings });
      devices.note(ids(users));
      return [
        {
          id: 'to-1',
          type: 3,
          event_type: 'm.room.encrypted',
          txn_id: 'to-1',
          body: '{"messages":{}}',
        },
      ];
    },
    encryptRoomEvent: async (_room: Id, type: string, text: string) => {
      await Promise.resolve();
      log.push('encrypt');
      seen.encrypted.push({ type, text });
      return '{"algorithm":"m.megolm.v1.aes-sha2","ciphertext":"X"}';
    },
  } as unknown as OlmMachine;
  return { machine, seen };
}

/** What the fake homeserver was asked: the last body of each kind of request, and every path. */
export type Requests = {
  readonly bodies: Map<string, string>;
  readonly paths: string[];
};

/** The log entry of a request: `PUT send m.room.encrypted`, `POST keys/claim`, `PUT sendToDevice`. */
function label(method: string, pathname: string): string {
  const path = pathname.replace('/_matrix/client/v3/', '');
  const send = /\/send\/([^/]+)\//.exec(path);
  if (send !== null) {
    return `${method} send ${decodeURIComponent(String(send[1]))}`;
  }
  return `${method} ${path.startsWith('sendToDevice') ? 'sendToDevice' : path}`;
}

/** Answers every `fetch` with success, except a request whose log entry is {@link failing}, and logs each. */
export function logFetch(log: Log, failing = ''): Requests {
  const requests: Requests = { bodies: new Map(), paths: [] };
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = new Request(input, init);
    const { pathname } = new URL(request.url);
    const entry = label(request.method, pathname);
    log.push(entry);
    requests.paths.push(pathname);
    requests.bodies.set(entry, await request.text());
    return entry === failing
      ? Response.json({ errcode: 'M_UNKNOWN', error: 'down' }, { status: 500 })
      : Response.json({ event_id: '$sent', one_time_keys: {} });
  });
  return requests;
}

/** What {@link withMachine} sets up around a desk. */
type Fitted<D> = {
  readonly desk: D;
  readonly log: Log;
  readonly seen: Seen;
  readonly requests: Requests;
};

/**
 * Makes a fake machine the open machine of every account, the member list
 * complete, and `fetch` a logging fake; {@link desk} is handed back with what
 * they record. The test file mocks `machineFor` and `ensureFullMembers`.
 */
export function withMachine<D>(desk: D, behaviour: Behaviour = {}): Fitted<D> {
  const log: Log = [];
  const { machine, seen } = fakeMachine(log, behaviour);
  vi.mocked(machineFor).mockResolvedValue(machine);
  vi.mocked(ensureFullMembers).mockResolvedValue(true);
  return { desk, log, seen, requests: logFetch(log) };
}
