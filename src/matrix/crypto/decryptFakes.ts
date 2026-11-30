/**
 * Fakes of the decryption tests (WFE-389): stand-ins for the library classes
 * `decrypt` constructs, a machine whose `decryptRoomEvent` answers a script
 * per event id and whose room-key callback the test can fire, and builders for
 * the encrypted and clear events the tests use. The tests mock `loadCrypto`
 * to answer {@link CRYPTO}; this file only provides the values.
 */
import { vi } from 'vitest';

import type { OlmMachine } from '../../crypto/machine';
import type { TimelineEvent } from '../../state/matrixTimelineTypes';

/** The pieces of the library the decryptor reads. */
export const CRYPTO = {
  RoomId: class {
    readonly value: string;
    constructor(value: string) {
      this.value = value;
    }
  },
  DecryptionSettings: class {
    readonly requirement: number;
    constructor(requirement: number) {
      this.requirement = requirement;
    }
  },
  TrustRequirement: { Untrusted: 0 },
  DecryptionErrorCode: { MissingRoomKey: 0, UnknownMessageIndex: 1, UnableToDecrypt: 6 },
  ShieldColor: { Red: 0, Grey: 1, None: 2 },
  ShieldStateCode: {
    AuthenticityNotGuaranteed: 0,
    UnknownDevice: 1,
    UnsignedDevice: 2,
    UnverifiedIdentity: 3,
    VerificationViolation: 4,
    MismatchedSender: 5,
  },
};

/** What the fake machine does for an event: open it, reject it, or return junk. */
type Outcome = Clear | { readonly error: unknown } | 'malformed';

/** An event that opens: its clear form, the colour of the sender's shield and why it is not clear. */
type Clear = { readonly clear: unknown; readonly color?: number; readonly code?: number };

/** A session the callback names. */
type KeyInfo = { readonly roomId: { readonly toString: () => string }; readonly sessionId: string };

/** What {@link fakeMachine} gives a test. */
export type FakeMachine = {
  readonly machine: OlmMachine;
  /** What each event id decrypts to; events without one reject with a missing key. */
  readonly outcomes: Map<string, Outcome>;
  readonly decrypt: ReturnType<typeof vi.fn>;
  /** How many callbacks were registered. */
  readonly registered: () => number;
  /** Tells the registered callback that the keys of {@link sessions} (room id, session id) arrived. */
  readonly keysArrived: (...sessions: readonly (readonly [string, string])[]) => Promise<void>;
};

/** A rejection like the library's: a code and maybe the withheld code. */
export function failure(code: number, withheldCode?: string): unknown {
  return { code, withheldCode, description: 'x' };
}

/** What `decryptRoomEvent` resolves with for a clear event. */
function opened(clear: unknown, color: number, code?: number): unknown {
  return {
    event: typeof clear === 'string' ? clear : JSON.stringify(clear),
    shieldState: () => ({ color, code, free: vi.fn() }),
    free: vi.fn(),
  };
}

/** The event id of the JSON the machine is asked to decrypt. */
function idOf(json: string): string {
  const parsed: unknown = JSON.parse(json);
  return (parsed as { event_id: string }).event_id;
}

/** A machine that decrypts as {@link outcomes} say; with no outcome an event is waiting for its key. */
export function fakeMachine(): FakeMachine {
  const outcomes = new Map<string, Outcome>();
  const callbacks: ((infos: readonly KeyInfo[]) => Promise<void>)[] = [];
  const decrypt = vi.fn(async (json: string) => {
    const outcome = outcomes.get(idOf(json)) ?? { error: failure(0) };
    if (outcome === 'malformed') {
      return await Promise.resolve(opened('{"nothing": true}', CRYPTO.ShieldColor.None));
    }
    if ('error' in outcome) {
      throw outcome.error;
    }
    const color = outcome.color ?? CRYPTO.ShieldColor.None;
    return await Promise.resolve(opened(outcome.clear, color, outcome.code));
  });
  const machine = {
    decryptRoomEvent: decrypt,
    registerRoomKeyUpdatedCallback: (callback: (infos: readonly KeyInfo[]) => Promise<void>) => {
      callbacks.push(callback);
    },
  } as unknown as OlmMachine;
  return {
    machine,
    outcomes,
    decrypt,
    registered: () => callbacks.length,
    keysArrived: async (...sessions) => {
      const infos = sessions.map(([room, sessionId]) => ({
        roomId: { toString: () => room },
        sessionId,
      }));
      await Promise.all(
        callbacks.map(async (callback) => {
          await callback(infos);
        }),
      );
    },
  };
}

/** An `m.room.encrypted` event {@link id} of the Megolm session {@link session}. */
export function encrypted(id: string, session = 'S1'): TimelineEvent {
  return {
    event_id: id,
    type: 'm.room.encrypted',
    sender: '@bob:wired.example',
    origin_server_ts: 5,
    content: { algorithm: 'm.megolm.v1.aes-sha2', session_id: session, ciphertext: 'x' },
    unsigned: { transaction_id: `txn-${id}` },
  };
}

/** The clear event an `m.text` message {@link body} decrypts to. */
export function clearText(body: string): Clear {
  return { clear: { type: 'm.room.message', content: { msgtype: 'm.text', body } } };
}
