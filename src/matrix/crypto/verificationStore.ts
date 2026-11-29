/**
 * The sessions, listeners and host of the verification module (WFE-393). A
 * session lives here from the moment its request is known until the module is
 * stopped; the machine holds the truth, the entry only the last
 * {@link VerificationSession} read from it, so listeners hear about changes
 * only. A listener that throws is skipped, so one broken subscriber never stops
 * the others.
 */
import type { VerificationSession } from './verificationSession';
import { type Timers, stopTimers } from './verificationTimers';
import type { OutgoingRequest } from '../../crypto/machine';

/** A verification the module follows. */
export type Entry = {
  readonly accountKey: string;
  /** The machine's id of the request: a to-device request id or a room event id. */
  readonly flowId: string;
  readonly direction: VerificationSession['direction'];
  /** The session as last read from the machine. */
  session: VerificationSession;
  /** A cancel code we chose ourselves (a timeout), which the machine does not know. */
  reason: string | null;
  readonly timers: Timers;
};

/** What the module needs from the app: a way to send, and a way to post in a room. */
export type VerificationHost = {
  /** Sends requests a machine call handed back, then whatever else the machine queued. */
  readonly send: (accountKey: string, requests: readonly OutgoingRequest[]) => Promise<void>;
  /** Posts the JSON {@link content} as an `m.room.message` and resolves its event id; null when it did not go. */
  readonly sendRoomEvent: (
    accountKey: string,
    roomId: string,
    content: string,
  ) => Promise<string | null>;
};

/** A function that wants a session. */
type SessionListener = (session: VerificationSession) => void;

/** The sessions, by id. */
const ENTRIES = new Map<string, Entry>();
/** Who hears about incoming requests, by account. */
const INCOMING = new Map<string, Set<SessionListener>>();
/** Who hears about every change of every session. */
const CHANGES = new Set<SessionListener>();
/** The app's way to send; null while the module is not started. */
let host: VerificationHost | null = null;

/** The id of the session of {@link flowId} of {@link accountKey}; flow ids repeat across accounts that share a room. */
export function idOf(accountKey: string, flowId: string): string {
  return `${accountKey}|${flowId}`;
}

/** The session entry named {@link id}. */
export function entryOf(id: string): Entry | undefined {
  return ENTRIES.get(id);
}

/** The session the UI sees for {@link id}; undefined when there is none. */
export function sessionOf(id: string): VerificationSession | undefined {
  return ENTRIES.get(id)?.session;
}

/** Changes what {@link entry} holds: the session as last read, or the cancel code we chose. */
export function patchEntry(entry: Entry, patch: Partial<Pick<Entry, 'session' | 'reason'>>): void {
  Object.assign(entry, patch);
}

/** Starts following {@link entry}. */
export function addEntry(entry: Entry): void {
  ENTRIES.set(entry.session.id, entry);
}

/** Calls every listener of {@link listeners} with {@link session}; one that throws is skipped. */
function call(listeners: Iterable<SessionListener>, session: VerificationSession): void {
  for (const listener of listeners) {
    try {
      listener(session);
    } catch {
      // A broken subscriber must not take the others down.
    }
  }
}

/** Tells the change listeners that {@link entry}'s session is new or changed. */
export function announceChange(entry: Entry): void {
  call(CHANGES, entry.session);
}

/** Tells the incoming listeners of {@link entry}'s account that its request arrived. */
export function announceIncoming(entry: Entry): void {
  call(INCOMING.get(entry.accountKey) ?? [], entry.session);
}

/** Adds {@link listener} to {@link set}; the returned function removes it again. */
function subscribe(set: Set<SessionListener>, listener: SessionListener): () => void {
  const own: SessionListener = (session) => {
    listener(session);
  };
  set.add(own);
  return () => {
    set.delete(own);
  };
}

/** Calls {@link listener} for every request that arrives for {@link accountKey}; the returned function unsubscribes. */
export function onIncoming(accountKey: string, listener: SessionListener): () => void {
  const set = INCOMING.get(accountKey) ?? new Set<SessionListener>();
  INCOMING.set(accountKey, set);
  return subscribe(set, listener);
}

/** Calls {@link listener} whenever any session appears or changes; the returned function unsubscribes. */
export function onSessionChange(listener: SessionListener): () => void {
  return subscribe(CHANGES, listener);
}

/** Sets the app's way to send; null takes it away. */
export function setHost(next: VerificationHost | null): void {
  host = next;
}

/** The app's way to send. */
export function hostOf(): VerificationHost | null {
  return host;
}

/** Forgets every session and stops its timers; the listeners stay. */
export function clearEntries(): void {
  for (const entry of ENTRIES.values()) {
    stopTimers(entry.timers);
  }
  ENTRIES.clear();
}
